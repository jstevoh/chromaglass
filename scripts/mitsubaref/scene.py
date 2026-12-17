#!/usr/bin/env python3
"""
Mitsuba 3 physical reference renderer for one ChromaGlass lab frame (PLAN 53-24).

Install dependency (CPU only, no CUDA, no cloud service):
    pip install mitsuba

Reads the binary/JSON frame dump exported by scripts/mitsubaref.mjs:
  - h(y, x): free-surface oil thickness in metres on the solver grid (N x N)
  - sigma(y, x, rgb): linear-light Beer-Lambert absorption coefficient (1/m)
  - lamp_nm / lamp_power: the 5500 K Planck spectrum from src/lib/filmTable.ts
  - camera & dish geometry from src/lib/turntable.ts and src/lib/lens.ts
  - ours(H, W, 3): ChromaGlass's own linear-light lab.scene() target

Builds the physical optical stack in Mitsuba 3 (variant scalar_spectral, CPU):
  - Two 2 mm BK7 glass plates enclosing the 2 mm liquid gap (nested dielectric
    stack with n_glass = 1.5168 so glass-liquid interfaces have real Fresnel
    reflectance without artificial air gaps or coplanar faces).
  - Water layer (n = 1.333) + oil heightfield mesh (n = 1.47, bottom surface
    at z = gap - h(y, x)) sharing the heterogeneous absorbing dye medium.
  - Area emitter under the dish carrying the normalized 5500 K Planck spectrum.
  - Thin-lens camera (50 mm f/4 on 36 mm sensor, conjugate distance for the
    central 1/1.5 = 2/3 of the 0.2 m dish) at 256x256, 256 samples.

Saves both linear-light images as EXR under scratch/mitsubaref/ and prints JSON
metrics for scripts/mitsubaref.mjs to format into the comparison table.
"""

import argparse
import json
import os
import sys
import tempfile
import time

import numpy as np
import mitsuba as mi

mi.set_variant('scalar_spectral')


def write_ply(path: str, verts: np.ndarray, faces: np.ndarray) -> None:
    """Write a binary little-endian triangle mesh PLY (no vertex normals -> smooth)."""
    with open(path, 'wb') as fp:
        header = (
            'ply\n'
            'format binary_little_endian 1.0\n'
            f'element vertex {len(verts)}\n'
            'property float x\n'
            'property float y\n'
            'property float z\n'
            f'element face {len(faces)}\n'
            'property list uchar int vertex_indices\n'
            'end_header\n'
        )
        fp.write(header.encode('ascii'))
        fp.write(verts.astype('<f4').tobytes())
        arr = np.empty(len(faces), dtype=np.dtype([('n', 'u1'), ('v', '<i4', 3)]))
        arr['n'] = 3
        arr['v'] = faces.astype('<i4')
        fp.write(arr.tobytes())


def build_oil_mesh(h_m: np.ndarray, dish_m: float, gap_m: float) -> tuple[np.ndarray, np.ndarray]:
    """
    Build a closed heightfield mesh for the oil layer lying against the top glass.

    Oil floats under the top plate, so its top lies just below the top glass at
    z = gap_m - eps and its underside sits at z = gap_m - 2*eps - h(y, x).
    Keeping a 1-micron clearance below the top glass and a minimum 1-micron
    thickness avoids coincident/zero-volume triangles while preserving the real
    oil-water meniscus geometry (1.47 vs 1.333).
    """
    ny, nx = h_m.shape
    xs = -0.5 * dish_m + (np.arange(nx, dtype=np.float32) + 0.5) * (dish_m / nx)
    ys = -0.5 * dish_m + (np.arange(ny, dtype=np.float32) + 0.5) * (dish_m / ny)
    X, Y = np.meshgrid(xs, ys)

    eps = 1e-6
    h_clamped = np.clip(h_m.astype(np.float32), 0.0, gap_m - 1e-5)
    z_top = np.full_like(h_clamped, gap_m - eps)
    z_bot = (gap_m - 2.0 * eps - h_clamped).astype(np.float32)

    v_top = np.stack([X, Y, z_top], axis=-1).reshape(-1, 3)
    v_bot = np.stack([X, Y, z_bot], axis=-1).reshape(-1, 3)
    verts = np.concatenate([v_top, v_bot], axis=0)

    idx = np.arange(ny * nx, dtype=np.int32).reshape(ny, nx)
    off = ny * nx

    # Top face (+Z outward normal)
    tf1 = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, :-1]], axis=-1).reshape(-1, 3)
    tf2 = np.stack([idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], axis=-1).reshape(-1, 3)
    # Bottom face (-Z outward normal)
    bf1 = np.stack([off + idx[:-1, :-1], off + idx[1:, :-1], off + idx[:-1, 1:]], axis=-1).reshape(-1, 3)
    bf2 = np.stack([off + idx[:-1, 1:], off + idx[1:, :-1], off + idx[1:, 1:]], axis=-1).reshape(-1, 3)

    walls = []
    for a, b in [
        (idx[0, :-1], idx[0, 1:]),
        (idx[-1, 1:], idx[-1, :-1]),
        (idx[1:, 0], idx[:-1, 0]),
        (idx[:-1, -1], idx[1:, -1]),
    ]:
        walls.append(np.stack([a, off + a, b], axis=-1))
        walls.append(np.stack([b, off + a, off + b], axis=-1))

    faces = np.concatenate([tf1, tf2, bf1, bf2] + walls, axis=0)
    return verts, faces


def rec709_luminance(rgb: np.ndarray) -> np.ndarray:
    """Linear-light Rec. 709 luminance Y."""
    c = np.maximum(rgb, 0.0)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]


def calibrate_lamp_scale(wls: list[float], power: list[float]) -> float:
    """
    Normalize the Planck lamp spectrum so an unobstructed bare emitter has
    unit luminance (Y = 1.0) in Mitsuba's linear sRGB film output.
    """
    wl_str = ', '.join(f'{w:.1f}' for w in wls)
    val_str = ', '.join(f'{p:.8e}' for p in power)
    cal_scene = mi.load_dict({
        'type': 'scene',
        'integrator': {'type': 'path', 'max_depth': 2},
        'sensor': {
            'type': 'perspective',
            'fov': 10.0,
            'to_world': mi.ScalarTransform4f.look_at(origin=[0, 0, 0.2], target=[0, 0, 0], up=[0, 1, 0]),
            'film': {'type': 'hdrfilm', 'width': 8, 'height': 8, 'pixel_format': 'rgb', 'rfilter': {'type': 'box'}},
            'sampler': {'type': 'independent', 'sample_count': 8, 'seed': 1},
        },
        'lamp': {
            'type': 'disk',
            'to_world': mi.ScalarTransform4f.translate([0, 0, -0.2]).scale([0.5, 0.5, 1.0]),
            'emitter': {'type': 'area', 'radiance': {'type': 'irregular', 'wavelengths': wl_str, 'values': val_str}},
        },
    })
    bare = np.array(mi.render(cal_scene))
    bare_y = float(np.mean(rec709_luminance(bare)))
    return 1.0 / max(bare_y, 1e-12)


def main() -> None:
    parser = argparse.ArgumentParser(description='Render ChromaGlass lab frame in Mitsuba 3')
    parser.add_argument('--meta', required=True, help='Path to scene metadata JSON')
    parser.add_argument('--h-bin', required=True, help='Path to float32 h array (N*N)')
    parser.add_argument('--sigma-bin', required=True, help='Path to float32 sigma array (N*N*3)')
    parser.add_argument('--ours-bin', required=True, help='Path to float32 ours RGBA array (M*M*4)')
    parser.add_argument('--out-dir', required=True, help='Output directory for EXR images')
    parser.add_argument('--spp', type=int, default=256, help='Samples per pixel')
    parser.add_argument('--seed', type=int, default=1, help='Sampler seed')
    parser.add_argument('--no-dye', action='store_true', help='Zero dye absorbance control')
    args = parser.parse_args()

    with open(args.meta, 'r', encoding='utf-8') as f:
        meta = json.load(f)

    n = int(meta['solverN'])
    res = int(meta['renderSize'])
    dish_m = float(meta['dishMetres'])
    gap_m = float(meta['gapMetres'])
    glass_m = float(meta['glassMetres'])
    n_glass = float(meta['iorGlass'])
    n_water = float(meta['iorWater'])
    n_oil = float(meta['iorOil'])
    focal_m = float(meta['focalLengthM'])
    sensor_m = float(meta['sensorWidthM'])
    f_number = float(meta['fNumber'])
    focus_mm = float(meta['focusMm'])
    view_scale = float(meta['viewScale'])  # 1.5 -> central 2/3 of the dish
    wls = meta['lampNm']
    power = meta['lampPower']

    h_arr = np.fromfile(args.h_bin, dtype=np.float32).reshape(n, n)
    sigma_arr = np.fromfile(args.sigma_bin, dtype=np.float32).reshape(n, n, 3)
    if args.no_dye:
        sigma_arr = np.zeros_like(sigma_arr)
    ours_rgba = np.fromfile(args.ours_bin, dtype=np.float32).reshape(res, res, 4)
    ours_rgb = np.maximum(ours_rgba[..., :3], 0.0)

    # Calibrate 5500 K Planck lamp so bare lamp luminance = 1.0 in linear light.
    lamp_scale = calibrate_lamp_scale(wls, power)
    wl_str = ', '.join(f'{w:.1f}' for w in wls)
    val_str = ', '.join(f'{p * lamp_scale:.8e}' for p in power)

    # Camera sits at the thin-lens conjugate distance framing field_w = dish_m / view_scale.
    field_m = dish_m / view_scale
    mag = sensor_m / field_m
    cam_z = focal_m * (1.0 + 1.0 / mag)
    target_z = 0.5 * gap_m
    fov_deg = float(np.degrees(2.0 * np.arctan((0.5 * field_m) / (cam_z - target_z))))
    aperture_radius = focal_m / (2.0 * f_number)
    focus_dist = max(0.01, cam_z - focus_mm * 1e-3)

    verts, faces = build_oil_mesh(h_arr, dish_m, gap_m)

    os.makedirs(args.out_dir, exist_ok=True)
    ours_exr = os.path.join(args.out_dir, 'ours.exr')
    mitsuba_exr = os.path.join(args.out_dir, 'mitsuba.exr')

    half_glass_xy = 0.5 * dish_m + 0.005
    half_glass_z = 0.5 * gap_m + glass_m
    vol_to_world = mi.ScalarTransform4f.translate([-0.5 * dish_m, -0.5 * dish_m, 0.0]).scale(
        [dish_m, dish_m, gap_m]
    )

    def render_pass(ply_path: str, sigma_1ch: np.ndarray) -> np.ndarray:
        """Render one scalar_spectral pass with a 1-channel dye volume (avoids RGB2Spec distortion)."""
        vg = mi.VolumeGrid(np.ascontiguousarray(sigma_1ch[np.newaxis, :, :, np.newaxis], dtype=np.float32))
        dye_med = {
            'type': 'heterogeneous',
            'albedo': 0.0,
            'sigma_t': {
                'type': 'gridvolume',
                'grid': vg,
                'to_world': vol_to_world,
            },
        }
        scene = mi.load_dict({
            'type': 'scene',
            'integrator': {'type': 'volpath', 'max_depth': 16},
            'sensor': {
                'type': 'thinlens',
                'fov': fov_deg,
                'aperture_radius': aperture_radius,
                'focus_distance': focus_dist,
                'to_world': mi.ScalarTransform4f.look_at(
                    origin=[0.0, 0.0, cam_z],
                    target=[0.0, 0.0, target_z],
                    up=[0.0, 1.0, 0.0],
                ),
                'film': {
                    'type': 'hdrfilm',
                    'width': res,
                    'height': res,
                    'pixel_format': 'rgb',
                    'rfilter': {'type': 'box'},
                },
                'sampler': {
                    'type': 'independent',
                    'sample_count': args.spp,
                    'seed': args.seed,
                },
            },
            # Outer glass sandwich (top and bottom 2 mm BK7 slabs) enclosing the liquid cavity.
            'glass_sandwich': {
                'type': 'cube',
                'to_world': mi.ScalarTransform4f.translate([0.0, 0.0, 0.5 * gap_m]).scale(
                    [half_glass_xy, half_glass_xy, half_glass_z]
                ),
                'bsdf': {'type': 'dielectric', 'int_ior': n_glass, 'ext_ior': 1.0},
            },
            # Water-filled liquid cavity between the glass plates (n_water inside, n_glass outside).
            'liquid_cavity': {
                'type': 'cube',
                'to_world': mi.ScalarTransform4f.translate([0.0, 0.0, 0.5 * gap_m]).scale(
                    [0.5 * dish_m, 0.5 * dish_m, 0.5 * gap_m]
                ),
                'bsdf': {'type': 'dielectric', 'int_ior': n_water, 'ext_ior': n_glass},
                'interior': dye_med,
            },
            # Oil layer heightfield mesh inside the liquid cavity (n_oil inside, n_water outside).
            'oil_mesh': {
                'type': 'ply',
                'filename': ply_path,
                'bsdf': {'type': 'dielectric', 'int_ior': n_oil, 'ext_ior': n_water},
                'interior': dye_med,
            },
            # Backlit projector lamp disk below the dish with the 5500 K Planck spectrum.
            'lamp': {
                'type': 'disk',
                'to_world': mi.ScalarTransform4f.translate([0.0, 0.0, -0.20]).scale([0.22, 0.22, 1.0]),
                'emitter': {
                    'type': 'area',
                    'radiance': {
                        'type': 'irregular',
                        'wavelengths': wl_str,
                        'values': val_str,
                    },
                },
            },
        })
        return np.maximum(np.array(mi.render(scene), dtype=np.float32), 0.0)

    with tempfile.TemporaryDirectory() as td:
        ply_path = os.path.join(td, 'oil.ply')
        write_ply(ply_path, verts, faces)

        t0 = time.perf_counter()
        if np.all(sigma_arr == 0.0):
            mitsuba_rgb = render_pass(ply_path, sigma_arr[..., 0])
        else:
            # Render each dye absorption band separately with a 1-channel scalar gridvolume so
            # Mitsuba's scalar_spectral variant evaluates exact per-channel Beer-Lambert without
            # srgb_to_spectrum collapsing saturated dyes to zero.
            mitsuba_rgb = np.empty((res, res, 3), dtype=np.float32)
            for ch in range(3):
                mitsuba_rgb[..., ch] = render_pass(ply_path, sigma_arr[..., ch])[..., ch]
        render_sec = time.perf_counter() - t0

    mi.Bitmap(ours_rgb.astype(np.float32)).write(ours_exr)
    mi.Bitmap(mitsuba_rgb.astype(np.float32)).write(mitsuba_exr)

    lum_ours = rec709_luminance(ours_rgb)
    lum_ref = rec709_luminance(mitsuba_rgb)

    # Liquid mask in the framed camera window (dish radius = dish_m / 2 = 0.1 m).
    px = -0.5 * field_m + (np.arange(res, dtype=np.float32) + 0.5) * (field_m / res)
    py = 0.5 * field_m - (np.arange(res, dtype=np.float32) + 0.5) * (field_m / res)
    PX, PY = np.meshgrid(px, py)
    liquid_mask = (PX * PX + PY * PY) <= (0.5 * dish_m) ** 2

    def stats(lum: np.ndarray) -> dict[str, float]:
        in_liq = lum[liquid_mask]
        mean_all = float(np.mean(lum))
        p999 = float(np.percentile(lum, 99.9))
        liq_mean = float(np.mean(in_liq))
        liq_std = float(np.std(in_liq))
        return {
            'meanExposure': mean_all,
            'p999Highlight': p999,
            'causticContrast': liq_std / max(liq_mean, 1e-12),
        }

    # Per-pixel relative difference map: |ours - mitsuba| / max(mitsuba, eps)
    rel_diff = np.abs(lum_ours - lum_ref) / np.maximum(lum_ref, 1e-4)

    out = {
        'renderSeconds': render_sec,
        'ours': stats(lum_ours),
        'mitsuba': stats(lum_ref),
        'relDiffMedian': float(np.median(rel_diff)),
        'relDiffP95': float(np.percentile(rel_diff, 95.0)),
        'oursExr': ours_exr,
        'mitsubaExr': mitsuba_exr,
        'noDye': bool(args.no_dye),
    }
    print(json.dumps(out))


if __name__ == '__main__':
    main()
