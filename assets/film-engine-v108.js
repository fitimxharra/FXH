/* FXH CAM v108 — film calibration engine.
 * Local/offline, no network calls. Per-channel tone curves and hue-selective
 * transforms; designed to complement the app's light CSS/camera processing.
 * Film emulation is an artistic approximation, not measured factory film LUTs.
 */
(function (root) {
  'use strict';
  const VERSION = '111.1';
  const PROFILES = Object.freeze({
    normal:     { toe:0, shoulder:0, r:0,g:0,b:0, sat:0, skin:1 },
    gold:       { toe:0.009, shoulder:0.020, r:0.014,g:0.004,b:-0.012, sat:0.025, skin:0.85 },
    agfa:       { toe:0.030, shoulder:0.045, r:0.006,g:0.003,b:-0.007, sat:-0.018, skin:0.95 },
    phoenix:    { toe:-0.035, shoulder:0.045, r:0.026,g:-0.009,b:-0.008, sat:0.125, skin:0.66 },
    cinestill:  { toe:0.020, shoulder:0.035, r:-0.012,g:0.001,b:0.021, sat:0.025, skin:0.83 },
    trix:       { toe:0.021, shoulder:0.034, r:0,g:0,b:0, sat:0, skin:1 },
    portra800:  { toe:0.038, shoulder:0.043, r:0.015,g:-0.002,b:-0.012, sat:-0.088, skin:1 },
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
    } else if(tone==='aerochrome') {
      const leaves=Math.max(hueWeight(h,112,64),hueWeight(h,158,48)*.75);
      const yellowLeaves=hueWeight(h,74,24)*.25;
      amount=Math.max(leaves,yellowLeaves)*.98;
      target=356;s=clamp(s*(1+amount*.30));
    } else return [r,g,b];
    const blend=amount;
    const delta=((target-h+540)%360)-180;
    return rgbFromHsv(h+delta*blend,s,v);
  }
  function processPixels(data,width,height,tone,settings={}) {
    tone=resolveTone(tone);
    const p=PROFILES[tone]||PROFILES.normal;
    if(!data || !width || !height || data.length<width*height*4) return data;
    const lut=curves(tone,settings);
    const satSetting=number(settings.saturation);
    const intensity=clamp(number(settings.analogIntensity,1.18),1,1.35);
    let saturation=1+clamp(satSetting,-100,90)*0.0048+p.sat*intensity;
    if(tone==='trix')saturation=0;
    let redscaleStrength=1;
    if(tone==='redscale') {
      // Lower effective ISO / overexposure gives more yellow and less dense red;
      // higher effective ISO / underexposure gives stronger red/orange.
      redscaleStrength=clamp(1+Math.log2(clamp(number(settings.filmISO,100),50,200)/100)*.16-number(settings.fade,5)/90,.66,1.22);
    }
    const tint = clamp(number(settings.tint), -40, 40) / 100;
    const highlights = clamp(number(settings.highlights), -60, 60) / 100;
    const fade = clamp(number(settings.fade), -40, 45) / 100;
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
      if(tone==='phoenix') {
        const lum=.2126*r+.7152*g+.0722*b;
        const dark=1-smoother(.13,.65,lum),light=smoother(.48,.92,lum);
        const skinHue=hsv(r,g,b)[0],skinProtection=hueWeight(skinHue,27,32)*.5,punch=1-.45*skinProtection;
        r=clamp((r-.47)*1.18+.47+.052*light*punch-.013*dark);
        g=clamp((g-.47)*1.18+.47-.033*dark-.018*light);
        b=clamp((b-.47)*1.18+.47+.048*dark-.048*light);
        const [h,s]=hsv(r,g,b),red=Math.max(hueWeight(h,2,43),hueWeight(h,353,40))*(1-skinProtection);
        r=clamp(r+red*.040*s);
      }
      if(tone==='aerochrome'){
        [r,g,b]=adjustSelective(r,g,b,tone,settings.fade);
        const [h,s]=hsv(r,g,b),sky=Math.max(hueWeight(h,213,58),hueWeight(h,186,38)*.7),darken=.19*sky*s;
        r=clamp(r-darken*.36);g=clamp(g-darken*.42);b=clamp(b-darken*.68);
      }
      // Modest additional analog character, preserving neutral and skin areas.
      if(tone==='gold') {
        const y=.2126*r+.7152*g+.0722*b, sun=smoother(.32,.92,y);
        r=clamp(r+.027*sun);g=clamp(g+.011*sun);b=clamp(b-.016*sun);
      }
      if(tone==='agfa'){
        const [hh,ss]=hsv(r,g,b),warm=hueWeight(hh,5,51)*ss,leaf=hueWeight(hh,116,55)*ss;
        r=clamp(r+.028*warm);g=clamp(g+.021*leaf);b=clamp(b-.017*warm-.011*leaf);
      }
      if(tone==='cinestill'){
        const y=.2126*r+.7152*g+.0722*b,shadow=(1-smoother(.10,.64,y))*.035;
        r=clamp(r-shadow*.4);b=clamp(b+shadow);
      }
      if(tone==='velvia'){
        const [hh,ss]=hsv(r,g,b),land=hueWeight(hh,116,80)*ss+0.7*hueWeight(hh,215,65)*ss;
        g=clamp(g+.023*land);b=clamp(b+.013*land);
      }
      if(tone==='purple'||tone==='turquoise') [r,g,b]=adjustSelective(r,g,b,tone,settings.fade);
      if(tint!==0) { g=clamp(g*(1-tint*.20));r=clamp(r*(1+tint*.042));b=clamp(b*(1+tint*.042)); }
      const yBefore=.2126*r+.7152*g+.0722*b;
      const hiWeight=smoother(.56,.98,yBefore);
      if(highlights!==0) { const correction=highlights*.24*hiWeight;r=clamp(r+correction);g=clamp(g+correction);b=clamp(b+correction); }
      if(fade!==0) { const toeWeight=(1-yBefore)*(1-yBefore),lift=fade*.11*toeWeight;r=clamp(r+lift);g=clamp(g+lift);b=clamp(b+lift); }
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
      ctx.putImageData(frame,0,0);
      return true;
    } catch (err) {
      console.warn('FXH CAM film v108: image color grading unavailable',err);
      return false;
    }
  }
  root.FXHFilmV108=Object.freeze({VERSION,PROFILES,LEGACY_ALIASES,resolveTone,curves,previewTables,processPixels,applyCanvas,applyRegion});
})(typeof window !== 'undefined' ? window : globalThis);
