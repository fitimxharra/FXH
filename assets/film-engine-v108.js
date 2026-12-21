/* FXH CAM v108 — film calibration engine.
 * Local/offline, no network calls. Per-channel tone curves and hue-selective
 * transforms; designed to complement the app's light CSS/camera processing.
 * Film emulation is an artistic approximation, not measured factory film LUTs.
 */
(function (root) {
  'use strict';
  const VERSION = '137.0';
  const PROFILES = Object.freeze({
    normal:     { toe:0, shoulder:0, r:0,g:0,b:0, sat:0, skin:1 },
    gold:       { toe:0.009, shoulder:0.020, r:0.014,g:0.004,b:-0.012, sat:0.025, skin:0.85 },
    superia:    { toe:0.006, shoulder:0.023, r:-0.019,g:0.019,b:0.009, sat:0.09, skin:0.92 },
    agfa:       { toe:0.024, shoulder:0.043, r:0.002,g:0.001,b:-0.003, sat:0.005, skin:0.95 },
    phoenix:    { toe:-0.035, shoulder:0.045, r:0.026,g:-0.009,b:-0.008, sat:0.125, skin:0.66 },
    cinestill:  { toe:0.020, shoulder:0.035, r:-0.012,g:0.001,b:0.021, sat:0.025, skin:0.83 },
    trix:       { toe:0.021, shoulder:0.034, r:0,g:0,b:0, sat:0, skin:1 },
    portra800:  { toe:0.035, shoulder:0.040, r:0.015,g:-0.002,b:-0.012, sat:-0.075, skin:1 },
    velvia:     { toe:0.003, shoulder:0.021, r:0.001,g:0.002,b:0.001, sat:0.050, skin:0.80 },
    aerochrome: { toe:-0.011, shoulder:0.041, r:0.005,g:-0.005,b:0.011, sat:0.105, skin:0.60 },
    redscale:   { toe:0.020, shoulder:0.055, r:0.025,g:0.008,b:-0.025, sat:0.070, skin:0.50 },
    purple:     { toe:0.013, shoulder:0.024, r:0,g:0,b:0.003, sat:0.035, skin:0.70 },
    turquoise:  { toe:0.013, shoulder:0.028, r:-0.002,g:0.003,b:0.007, sat:0.028, skin:0.44 }
  });
  const LEGACY_ALIASES = Object.freeze({ fuji:'portra800', ektachrome:'gold' });
  const resolveTone = name => PROFILES[name] ? name : (LEGACY_ALIASES[name] || 'normal');
  const clamp = (n, a=0, b=1) => n<a?a:n>b?b:n;
  const smoother = (a,b,v) => { const t=clamp((v-a)/(b-a)); return t*t*(3-2*t); };
  const number = (v, def=0) => Number.isFinite(Number(v)) ? Number(v) : def;
  function makeCurves(tone, settings={}) {
    tone=resolveTone(tone);
    const p=PROFILES[tone] || PROFILES.normal;
    const shadow = clamp(number(settings.shadowLift)/30,0,0.8);
    const toe = p.toe + shadow*0.034;
    const shoulder = p.shoulder;
    const contrast = clamp(number(settings.contrast),-35,40)*0.001;
    const tables = {r:new Uint8Array(256),g:new Uint8Array(256),b:new Uint8Array(256)};
    for (let i=0;i<256;i++) {
      const x=i/255;
      const toeW=(1-x)**2.5*(1-Math.exp(-x/0.055));
      const hiW=smoother(.55,1,x);
      const midW=Math.sin(Math.PI*x)**2;
      let base = x + toe*toeW - shoulder*hiW + contrast*(x-.5)*midW;
      for (const key of ['r','g','b']) {
        const warmth=clamp(number(settings.warmth)/100,-.5,.5);
        const wbTint=(key==='r'?warmth*.012:key==='b'?-warmth*.014:0)*midW;
        const tint = p[key]*midW+wbTint;
        tables[key][i]=Math.round(clamp(base+tint)*255);
      }
    }
    return tables;
  }
  const lutCache = new Map();
  function curves(tone,settings) {
    tone=resolveTone(tone);
    const key=[tone,number(settings?.shadowLift),number(settings?.contrast),number(settings?.warmth)].join('|');
    if (lutCache.has(key)) return lutCache.get(key);
    const result=makeCurves(tone,settings);
    if (lutCache.size>80) lutCache.clear();
    lutCache.set(key,result);
    return result;
  }
  function previewTables(tone,settings={}) {
    const c=curves(tone,settings), out={};
    for (const ch of ['r','g','b']) {
      let vals=[];
      for(let i=0;i<17;i++) vals.push((c[ch][Math.round(i/16*255)]/255).toFixed(4));
      out[ch]=vals.join(' ');
    }
    return out;
  }
// v112. Shared sRGB transforms for camera, viewfinder and Film Lab.
// Contrast, chroma, shadow lift, highlight compression, warm and green offsets.
const grades={
 normal:[0,1,0,0,0,0], gold:[.08,1.09,4,8,10,3],
 superia:[.10,1.10,3,9,-5,5],agfa:[-.08,.88,12,13,-3,3], phoenix:[.43,1.25,2,10,8,-5],
 cinestill:[.14,.96,4,8,-9,1], trix:[.29,0,4,5,0,0],
 portra800:[-.15,.84,10,15,3,0],velvia:[.23,1.26,2,7,-1,1],
 aerochrome:[.16,1.06,3,8,0,-1],redscale:[.09,1.02,6,8,2,0],
 purple:[.06,1.01,4,7,0,0],turquoise:[.09,.99,4,8,0,1]
};
function processPixels(data,width,height,tone,settings={}){
 tone=resolveTone(tone);
 if(!data||data.length<width*height*4)return data;
 const [contrast,sat,toe,roll,warm,green]=grades[tone];
 const lift=clamp(number(settings.fade)/100,-1,1)*32;
 const shadows=clamp(number(settings.shadowLift),-100,100)*.34;
 const exposure=clamp(number(settings.exposure112),-25,25);
 const redBias=clamp(Math.log2(Math.max(1,number(settings.filmISO,100))/100),-1,1);
 if(tone==='normal'&&!lift&&!shadows&&!exposure)return data;
 for(let i=0;i<width*height*4;i+=4){
   if(!data[i+3])continue;
   const R=data[i],G=data[i+1],B=data[i+2];
   const y=.2126*R+.7152*G+.0722*B, t=y/255, mid=4*t*(1-t);
   const low=(1-t)**2, high=t*t;
   const skin=smoother(1,25,R-G)*smoother(-4,18,G-B)*(1-smoother(65,140,R-B));
   const leaf=smoother(0,23,Math.min(G-B,(G-R)*.85+(G-B)*.45))*(1-skin);
   const sky=smoother(2,58,B-R)*smoother(-8,28,B-G);
   const light=y+contrast*(y-127.5)*mid+(toe+lift+shadows)*low-roll*high+exposure*mid;
   const gain=sat+(1-sat)*skin*.74;
   const w=warm*mid*(1-.62*skin), k=green*mid;
   let r=(R-y)*gain+w,g=(G-y)*gain+k,b=(B-y)*gain-w;
   switch(tone){
     case 'gold': r+=5*high;g+=3*high;b-=5*high;break;
     case 'superia':r-=9*leaf+4*low;g+=9*leaf+4*low-4*skin;b+=6*leaf+4*low;break;
     case 'agfa':g+=6*leaf;b+=7*low;r+=7*smoother(20,100,R-G);break;
     case 'phoenix':r+=(21*mid+9*smoother(25,110,R-G))*(1-skin);b+=8*low-9*high;g-=8*mid*(1-skin);break;
     case 'cinestill':r-=14*low;g+=8*low;b+=32*low;r+=9*high;b-=6*high;break;
     case 'portra800':r+=4*mid;g+=3*mid;b+=6*low+2*mid;r+=(R-y)*.045*skin;b+=(B-y)*.045*skin;break;
     case 'velvia':g+=19*leaf;b+=23*sky;r-=12*(sky+leaf);g-=5*sky;b-=7*leaf;break;
     case 'aerochrome':r+=leaf*(80+g-r);g-=leaf*(45+g);b-=38*sky;break;
     case 'purple':{
       const violet=mid*(1-.85*skin);
       r+=10*violet;g-=8*violet;b+=19*violet;
       r+=leaf*(37+g-r);b+=leaf*(55+g-b);g-=leaf*(32+g);break;}
     case 'turquoise':{
       const cyan=mid*(1-.9*skin);
       r-=18*cyan;g+=10*cyan;b+=13*cyan;
       const amber=smoother(6,74,R-B)*(1-.96*Math.max(skin,smoother(2,19,R-G)*smoother(-12,6,G-B)));
       r+=86*sky-85*amber-20*leaf;g+=24*amber+9*leaf;b+=76*amber-88*sky+37*leaf;break;
     }
     case 'redscale':{
       const power=(.72+.10*redBias)*(1-.55*skin);
       r=r*.72+power*(35*mid+9*low);g=g*.74+power*(14*high-10*low);b=b*.62-power*(42*mid+22*high);break;
     }
     case 'trix':r=g=b=.07*(R-G)-.02*(B-G);break;
   }
   // Compress chroma near the gamut boundary instead of clipping individual channels.
   const peak=Math.max(r,g,b,0),neg=Math.max(-r,-g,-b,0);
   const ratio=Math.max(peak/Math.max(.01,255-light),neg/Math.max(.01,light));
   const scale=ratio>.84?(1-.16/(1+(ratio-.84)/.16))/ratio:1;
   data[i]=Math.round(clamp(light+r*scale,0,255));
   data[i+1]=Math.round(clamp(light+g*scale,0,255));
   data[i+2]=Math.round(clamp(light+b*scale,0,255));
 }
 return data;
}
function finish112(data,w,h,tone,amount){
 const grain=Math.min(34,Math.max(0,Number(amount)||0))*.76;
 if(tone==='cinestill'){
   // Sample a fixed highlight mask so halation cannot spread on repeated reads.
   const mask=new Uint8Array(w*h);
   for(let i=0;i<mask.length;i++)mask[i]=Math.max(0,data[4*i+1]-202);
   const d=Math.max(1,Math.round(Math.min(w,h)/320));
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const i=y*w+x,j=4*i;
     if(data[j+1]>=215||!data[j+3])continue;
     let glow=0;
     for(let radius=d;radius<=d*3;radius+=d){
       const l=Math.max(0,x-radius),r=Math.min(w-1,x+radius);
       const u=Math.max(0,y-radius)*w,v=Math.min(h-1,y+radius)*w;
       glow+=Math.max(mask[u+l],mask[u+x],mask[u+r],mask[y*w+l],mask[y*w+r],mask[v+l],mask[v+x],mask[v+r])*(4-radius/d);
     }
     data[j]+=glow*.135*(1-data[j+1]/215);
   }
 }else if(tone==='phoenix'){
   const stride=Math.max(1,Math.round(Math.min(w,h)/240)),scale=.09;
   for(let y=stride;y<h-stride;y++)for(let x=stride;x<w-stride;x++){
     let i=(y*w+x)*4;
     const bright=Math.max(data[i-4*stride+1],data[i+4*stride+1],data[i-w*4*stride+1],data[i+w*4*stride+1]);
     if(bright>208){
       const glow=(bright-208)*scale*(1-data[i+1]/255);
       data[i]+=glow;data[i+1]+=glow*.22;
     }
   }
 }
 if(!grain)return;
 let s=123456789;
 for(let i=0;i<data.length;i+=4){
   s^=s<<13;s^=s>>>17;s^=s<<5;
   const y=(data[i]+2*data[i+1]+data[i+2])/1020;
   const n=((s&65535)/65535+(s>>>16)/65535-1)*grain*4*y*(1-y);
   data[i]+=n;data[i+1]+=n;data[i+2]+=n;
 }
}
  function applyRegion(ctx,x,y,width,height,tone,settings={}) {
    if(!ctx||width<=0||height<=0) return false;
    tone=resolveTone(tone);
    try {
      const frame=ctx.getImageData(x,y,width,height);
      processPixels(frame.data,width,height,tone,settings);
      ctx.putImageData(frame,x,y);
      return true;
    } catch (err) {
      console.warn('FXH CAM film v108: region grading unavailable',err);
      return false;
    }
  }
  function applyCanvas(ctx,width,height,tone,settings={}) {
    if(!ctx||width<=0||height<=0) return false;
    tone=resolveTone(tone);
    try {
      const frame=ctx.getImageData(0,0,width,height);
      processPixels(frame.data,width,height,tone,settings);
      finish112(frame.data,width,height,tone,settings.grain);ctx.putImageData(frame,0,0);
      return true;
    } catch (err) {
      console.warn('FXH CAM film v108: image color grading unavailable',err);
      return false;
    }
  }
  root.FXHFilmV108=Object.freeze({VERSION,PROFILES,LEGACY_ALIASES,resolveTone,curves,previewTables,finish112,processPixels,applyCanvas,applyRegion});
})(typeof window !== 'undefined' ? window : globalThis);
