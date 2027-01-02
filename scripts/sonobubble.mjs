/**
 * One bubble under sound, worked out from its own equations (PLAN 34a-22-sonoluminescence).
 *
 *   node scripts/sonobubble.mjs            what one bubble does, pressure by pressure
 *   node scripts/sonobubble.mjs --table    the rows lib/sono.ts holds
 *
 * The app does not run this: a cycle is some ten milliseconds of work for one
 * bubble, and the dish has two thousand. It is where the table in
 * src/lib/sono.ts comes from, and `npm run sonofield` works a few rows out
 * again here and holds the table to them, so neither can drift from the other.
 *
 * The bubble is argon and water vapour, its wall moved by Keller and Miksis's
 * equation (J. Acoust. Soc. Am. 68, 628, 1980), which is Rayleigh and
 * Plesset's with the sound the collapse throws away. Its heat and its vapour
 * cross the wall through a boundary layer as thick as they can diffuse in the
 * time the radius takes to change (Toegel and others, Phys. Rev. Lett. 85,
 * 3165, 2000), which is what sets how hot it gets: vapour that is trapped in
 * the collapse soaks up its heat, and it is why cold water glows brightest.
 * The light is the glow of a gas barely ionized, electrons slowed by ions and
 * caught by them, with the gas's own opacity (Hilgenfeldt, Grossmann and
 * Lohse, Nature 398, 402, 1999). Left out: the chemistry of the vapour, so
 * the temperatures here are some thousands of degrees high.
 */
import { pathToFileURL } from 'node:url';

const K = 1.380649e-23, H = 6.62607e-34, C0 = 2.998e8, QE = 1.602e-19, EPS = 8.854e-12;
/** Water at 5 C, argon, and a sound of 26.5 kHz. */
export const P = { f: 26500, rho: 1000, c: 1426, eta: 1.52e-3, sig: 0.0749, p0: 101325, T0: 278.15, pv: 872, R0: 5e-6, lam: 0.0178, ionEv: 15.76 };
// The atoms' own volume, argon's, m3 each.
const Bv=5.1e-29;
export function cycle(Pa,R0=P.R0,ncyc=3,lightOn=true,opt={}){
  const {f,rho,c,eta,sig,p0,T0,pv}=P,w=2*Math.PI*f,T=1/f;
  const V=r=>4/3*Math.PI*r*r*r;
  const nAr=(p0+2*sig/R0-pv)*V(R0)/(K*T0);
  const Pe=opt.vap===false?0:pv;
  const pg=(y)=>{const N=nAr+y[3];return N*K*y[2]/(V(y[0])-N*Bv);};
  const rhs=(t,y)=>{
    const [R,U,Te,nv]=y,A=4*Math.PI*R*R,Vd=A*U,N=nAr+nv,Vf=V(R)-N*Bv,p=N*K*Te/Vf;
    const n=N/V(R),n0=p0/(K*T0);
    const lam=P.lam*Math.sqrt(Te/T0)*(1+ (nv/N)*0.3); // W/mK argon, kinetic sqrt(T)
    const D=23.55e-6*Math.sqrt(Te/T0)*(n0/n);
    const cp=2.5*n*K, chi=lam/cp;
    const ltRel=R/Math.max(Math.abs(U),1e-9);
    const lth=Math.min(R/Math.PI,Math.sqrt(chi*ltRel)), ld=Math.min(R/Math.PI,Math.sqrt(D*ltRel));
    const nvd=Pe?A*D*(Pe/(K*T0)-nv/V(R))/ld:0;
    const Qd=A*lam*(T0-Te)/lth;
    // water vapour heat: 3 dof trans+3 rot + vib (theta 2295,5255,5400)
    let cvw=3,ev=3*Te; for(const th of [2295,5255,5400]){const x=th/Te; if(x<60){const e=Math.exp(x);cvw+=x*x*e/((e-1)*(e-1));ev+=th/(e-1);}}
    const Cv=K*(1.5*nAr+cvw*nv);
    const Ed=Qd-p*Vd+nvd*K*(4*T0-ev);
    const Td=Ed/Cv;
    const pd=p*(Td/Te+nvd/N-(Vd-nvd*Bv)/Vf);
    const ps=-Pa*Math.sin(w*t), psd=-Pa*w*Math.cos(w*t);
    const M=U/c;
    const num=(1+M)*(p-p0-ps)+R/c*(pd-psd)-4*eta*U/R-2*sig/R-1.5*rho*U*U*(1-M/3);
    const Rdd=num/((1-M)*rho*R+4*eta/c);
    return [U,Rdd,Td,nvd,Vd,p];
  };
  // RK45 Cash-Karp
  const a=[[1/5],[3/40,9/40],[3/10,-9/10,6/5],[-11/54,5/2,-70/27,35/27],[1631/55296,175/512,575/13824,44275/110592,253/4096]],cs=[1/5,3/10,3/5,1,7/8];
  const b5=[37/378,0,250/621,125/594,0,512/1771],b4=[2825/27648,0,18575/48384,13525/55296,277/14336,1/4];
  let y=[R0,0,T0,pv*V(R0)/(K*T0)],t=0,h=T*1e-4;
  const tEnd=ncyc*T,t0=(ncyc-1)*T; let out=null,steps=0;
  const LN=41,lam0=300e-9,lam1=800e-9; const spec=new Float64Array(LN);
  out={Rmax:0,Rmin:1,Tmax:0,Vs:0,Vc:0,V:0,Rm:0,Vd2:0,Wv:0,Wg:0,phot:0,E:0,spec,trace:[]};
  while(t<tEnd&&steps<4e6){ steps++;
    if(t+h>tEnd)h=tEnd-t; if(t<t0&&t+h>t0)h=t0-t;
    const k=[rhs(t,y)];
    for(let i=0;i<5;i++){const yy=y.slice();for(let j=0;j<=i;j++)for(let q=0;q<4;q++)yy[q]+=h*a[i][j]*k[j][q];k.push(rhs(t+cs[i]*h,yy));}
    let err=0;const yn=y.slice();const sc=[1e-8,1,10,nAr*1e-3];
    for(let q=0;q<4;q++){let d5=0,d4=0;for(let i=0;i<6;i++){d5+=b5[i]*k[i][q];d4+=b4[i]*k[i][q];}yn[q]+=h*d5;err=Math.max(err,Math.abs(h*(d5-d4))/(1e-6*(Math.abs(y[q])+sc[q])));}
    if(!(err<=1)||yn[0]<=0){h*=Math.max(0.1,0.9*Math.pow(err||1e9,-0.25));if(!Number.isFinite(h)||h<1e-18)h=1e-17;continue;}
    if(t>=t0){const s=Math.sin(w*(t+h/2)),co=Math.cos(w*(t+h/2)),R=(y[0]+yn[0])/2,U=(y[1]+yn[1])/2,Te=(y[2]+yn[2])/2,v=V(R),vd=4*Math.PI*R*R*U;
      out.Rmax=Math.max(out.Rmax,R);out.Rmin=Math.min(out.Rmin,R);if(Te>out.Tmax)out.Tmax=Te;
      out.Vs+=v*s*h;out.Vc+=v*co*h;out.V+=v*h;out.Rm+=R*h;out.Vd2+=vd*vd*h;out.Wv+=16*Math.PI*eta*R*U*U*h;
      const pp=pg([R,U,Te,(y[3]+yn[3])/2]);out.Wg+=-pp*vd*h;
      if(lightOn&&Te>4000){const n=nAr/v; for(let l=0;l<LN;l++){const la=lam0+(lam1-lam0)*l/(LN-1),nu=C0/la,x=H*nu/(K*Te);
          const kap=16*Math.PI**2/(3*Math.sqrt(3))*QE**6*K*Te*n/((4*Math.PI*EPS)**3*H**4*C0*nu**3)*Math.exp(-(P.ionEv*QE-H*nu)/(K*Te));
          const z=kap*R; const em=z<1e-3?4*z/3:1+Math.exp(-2*z)/z+(Math.exp(-2*z)-1)/(2*z*z);
          const B=2*Math.PI*H*C0*C0/(la**5*(Math.exp(x)-1)); // exitance per m
          const pw=4*Math.PI*R*R*B*em; spec[l]+=pw*h; }}
      if(opt.trace)out.trace.push([t-t0,R,Te]);
    }
    t+=h;y=yn;h*=Math.min(4,0.9*Math.pow(Math.max(err,1e-8),-0.2));h=Math.min(h,T/400);
  }
  for(const q of ['Vs','Vc','V','Rm','Vd2'])out[q]/=T; out.Wv*=f;out.Wg*=f;
  const dl=(lam1-lam0)/(LN-1);for(let l=0;l<LN;l++){out.E+=spec[l]*dl;out.phot+=spec[l]*dl/(H*C0/(lam0+dl*l));}
  out.steps=steps;out.yEnd=y[0];return out;
}

/** The eye's three curves (Wyman, Sloan and Shirley, JCGT 2(2), 2013) at a wavelength in nm. */
function eye(l) {
  const g = (m, a, b) => Math.exp(-0.5 * ((l - m) * (l < m ? a : b)) ** 2);
  return [1.056 * g(599.8, 0.0264, 0.0323) + 0.362 * g(442, 0.0624, 0.0374) - 0.065 * g(501.1, 0.049, 0.0382),
    0.821 * g(568.8, 0.0213, 0.0247) + 0.286 * g(530.9, 0.0613, 0.0322),
    1.217 * g(437, 0.0845, 0.0278) + 0.681 * g(459, 0.0385, 0.0725)];
}
/** A flash's colour on a screen (linear sRGB), in lumens' units that do not matter: the table is scaled by its brightest row. */
export function flashRgb(spec) {
  const xyz = [0, 0, 0];
  spec.forEach((w, i) => { const e = eye(300 + 500 * i / (spec.length - 1)); for (let q = 0; q < 3; q++) xyz[q] += w * e[q]; });
  const [x, y, z] = xyz;
  return [3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.204 * y + 1.057 * z];
}

/**
 * The bubble's answer to a sound of `pa` pascals, as lib/sono.ts holds it:
 * the two parts of its mean volume that the sound's slope pulls on (m3), its
 * mean radius (m), how hard its volume swings (m3/s), what it takes from the
 * sound (W), and its light's colour.
 */
export function sonoRow(pa, cycles = 5) {
  const o = cycle(pa, P.R0, cycles);
  return { row: [o.Vs, o.Vc, o.Rm, Math.sqrt(o.Vd2), o.Wv + Math.max(0, o.Wg)], rgb: flashRgb(Array.from(o.spec)), phot: o.phot, Tmax: o.Tmax, Rmax: o.Rmax };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rows = [];
  for (let i = 0; i <= 40; i++) rows.push({ pa: i * 5000, ...sonoRow(i * 5000) });
  const top = Math.max(...rows.map((r) => 0.2126 * r.rgb[0] + 0.7152 * r.rgb[1] + 0.0722 * r.rgb[2]));
  for (const r of rows) {
    const rgb = r.rgb.map((v) => Math.max(0, v / top));
    if (process.argv.includes('--table')) console.log(`  [${[...r.row, ...rgb].map((v) => (Math.abs(v) < 1e-30 ? '0' : v.toPrecision(4))).join(', ')}],`);
    else console.log(`${(r.pa / 1e5).toFixed(2)} bar  Rmax ${(r.Rmax * 1e6).toFixed(1)} um  ${r.Tmax.toFixed(0)} K  ${r.phot.toExponential(1)} photons  Vs ${r.row[0].toExponential(2)}  Vc ${r.row[1].toExponential(2)}  swing ${r.row[3].toExponential(2)}  loss ${r.row[4].toExponential(2)} W  rgb ${rgb.map((v) => v.toFixed(3)).join(' ')}`);
  }
}
