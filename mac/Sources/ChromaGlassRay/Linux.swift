// On anything but a Mac this module is empty: the ray tracer is Metal's hardware ray
// tracing and MetalFX, and the page's plate shader is what every other machine draws.
// The file exists so the package still resolves and builds where the core's check runs.
#if !(canImport(Metal) && canImport(MetalFX))
public enum ChromaGlassRayUnavailable {}
#endif
