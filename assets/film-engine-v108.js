/* FXH CAM v108 — film calibration engine.
 * Local/offline, no network calls. Per-channel tone curves and hue-selective
 * transforms; designed to complement the app's light CSS/camera processing.
 * Film emulation is an artistic approximation, not measured factory film LUTs.
 */
(function (root) {
  'use strict';
  const VERSION = '114.0';
  const PROFILES = Object.freeze({
    normal:     { toe:0, shoulder:0, r:0,g:0,b:0, sat:0, skin:1 },
    gold:       { toe:0.009, shoulder:0.020, r:0.014,g:0.004,b:-0.012, sat:0.025, skin:0.85 },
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
  const resolveTone = name => ({fuji:'portra800',ektachrome:'gold'})[name] || name;
  const clamp = (n, a=0, b=1) => n<a?a:n>b?b:n;
  const smoother = (a,b,v) => { const t=clamp((v-a)/(b-a)); return t*t*(3-2*t); };
  const number = (v, def=0) => Number.isFinite(Number(v)) ? Number(v) : def;
  function makeCurves(tone, settings={}) {
    tone=resolveTone(tone); const p=PROFILES[tone] || PROFILES.normal;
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
  // Fast HSV conversion in [0,1] used only for the two experimental films.
  function hsv(r,g,b) {
    const mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn;
    let h=0;
    if (d>0.00001) {
      if(mx===r)h=((g-b)/d)%6;
      else if(mx===g)h=(b-r)/d+2;
      else h=(r-g)/d+4;
      h=(h*60+360)%360;
    }
    return [h,mx<0.00001?0:d/mx,mx];
  }
  function rgbFromHsv(h,s,v) {
    h=((h%360)+360)%360;
    const C=v*s,x=C*(1-Math.abs((h/60)%2-1)),m=v-C;
    let r,g,b;
    if(h<60)[r,g,b]=[C,x,0];
    else if(h<120)[r,g,b]=[x,C,0];
    else if(h<180)[r,g,b]=[0,C,x];
    else if(h<240)[r,g,b]=[0,x,C];
    else if(h<300)[r,g,b]=[x,0,C];
    else [r,g,b]=[C,0,x];
    return [r+m,g+m,b+m];
  }
  function hueDistance(h,c) { return Math.abs((h-c+540)%360-180); }
  function hueWeight(h,center,width) { const t=clamp(1-hueDistance(h,center)/width); return t*t*(3-2*t); }
  function adjustSelective(r,g,b,tone,exposure) {
    let [h,s,v]=hsv(r,g,b);
    if (s<0.075) return [r,g,b]; // preserve genuinely neutral areas
    let target=h, amount=0;
    if(tone==='purple') {
      const greens=Math.max(hueWeight(h,111,68),hueWeight(h,165,46)*.7);
      const yellow=hueWeight(h,61,40)*.42;
      amount=Math.max(greens,yellow)*.93;
      target=greens>yellow?290:325;
      s=clamp(s*(1+amount*.16));
    } else if(tone==='turquoise') {
      const sky=hueWeight(h,212,66);
      const foliage=hueWeight(h,119,65);
      const skin=hueWeight(h,28,43);
      amount=Math.max(sky*.96,foliage*.58,skin*.86);
      if(sky>=foliage&&sky>=skin)target=35;
      else if(foliage>=skin)target=158;
      else target=190;
      s=clamp(s*(1+amount*.14));
    } else return [r,g,b];
    const blend=amount;
    const delta=((target-h+540)%360)-180;
    return rgbFromHsv(h+delta*blend,s,v);
  }
  function processPixels(data,width,height,tone,settings={}) {
    tone=resolveTone(tone); const p=PROFILES[tone]||PROFILES.normal;
    if(!data || !width || !height || data.length<width*height*4) return data;
    const lut=curves(tone,settings);
    const satSetting=number(settings.saturation);
    let saturation=1+clamp(satSetting,-100,90)*0.0048+p.sat;
    if(tone==='trix')saturation=0;
    let redscaleStrength=1;
    if(tone==='redscale') {
      // Lower effective ISO / overexposure gives more yellow and less dense red;
      // higher effective ISO / underexposure gives stronger red/orange.
      redscaleStrength=clamp(1+Math.log2(clamp(number(settings.filmISO,100),50,200)/100)*.16-number(settings.fade,5)/90,.66,1.22);
    }
    for(let i=0;i<width*height*4;i+=4) {
      if (data[i+3]===0) continue;
      let r=lut.r[data[i]]/255,g=lut.g[data[i+1]]/255,b=lut.b[data[i+2]]/255;
      if(tone==='trix') {
        const y=0.27*r+0.67*g+0.06*b;
        const bw=clamp(y);data[i]=data[i+1]=data[i+2]=Math.round(bw*255);
        continue;
      }
      if(tone==='redscale') {
        const Y=.23*r+.70*g+.07*b;
        r=clamp(r+.10*redscaleStrength*(.35+.65*Y));
        g=clamp(g*(1-.13*redscaleStrength)+.037*Y);
        b=clamp(b*(1-.28*redscaleStrength));
      }
      if(tone==='cinestill') {
        // A fixed cool daylight bias; real 3200 K sensor-level WB needs device support.
        // Preserve skin and neutral highlights as much as possible.
        const v=.25+.75*(1-(r+g+b)/3);
        r=clamp(r*(1-.015*v));b=clamp(b*(1+.028*v));
      }
      if(tone==='phoenix'){ const y=.22*r+.72*g+.06*b; r=clamp(r*1.07+y*.01);g=clamp(g*.955);b=clamp(b*.96); }
      if(tone==='aerochrome'){ const oldR=r,oldG=g,oldB=b; const foliage=clamp((oldG-Math.max(oldR,oldB)*.72)*2.4);r=clamp(oldR*.83+foliage*.80);g=clamp(oldG*(1-foliage*.76));b=clamp(oldB*.83+foliage*.13); }
      if(tone==='purple'||tone==='turquoise') [r,g,b]=adjustSelective(r,g,b,tone,settings.fade);
      const lum=.2126*r+.7152*g+.0722*b;
      const spread=(tone==='portra800'||tone==='agfa') ?
        1-0.18*hueWeight(hsv(r,g,b)[0],30,45) : 1;
      const factor=1+(saturation-1)*spread;
      r=clamp(lum+(r-lum)*factor);
      g=clamp(lum+(g-lum)*factor);
      b=clamp(lum+(b-lum)*factor);
      data[i]=Math.round(r*255);data[i+1]=Math.round(g*255);data[i+2]=Math.round(b*255);
    }
    return data;
  }
  function applyRegion(ctx,x,y,width,height,tone,settings={}) {
    tone=resolveTone(tone); if(!PROFILES[tone]||!ctx||width<=0||height<=0) return false;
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
    tone=resolveTone(tone); if(!PROFILES[tone]||!ctx||width<=0||height<=0) return false;
    try {
      const frame=ctx.getImageData(0,0,width,height);
      processPixels(frame.data,width,height,tone,settings);
      ctx.putImageData(frame,0,0);
      return true;
    } catch (err) {
      console.warn('FXH CAM film v108: image color grading unavailable',err);
      return false;
    }
  }
  root.FXHFilmV108=Object.freeze({VERSION,PROFILES,curves,previewTables,processPixels,applyCanvas,applyRegion});
})(typeof window !== 'undefined' ? window : globalThis);
