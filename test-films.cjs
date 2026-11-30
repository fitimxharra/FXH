/* FXH CAM 108 offline verification: run `node tests/test-films.cjs` */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const script = fs.readFileSync(path.join(__dirname,'../assets/film-engine-v108.js'),'utf8');
const sandbox={console};vm.runInNewContext(script,sandbox);
const engine=sandbox.FXHFilmV108;
const assert=(cond,msg)=>{if(!cond)throw new Error(msg)};
function pixel(tone,rgb,settings={}) {
  const data=new Uint8ClampedArray([...rgb,255]);
  engine.processPixels(data,1,1,tone,settings);
  return [...data.slice(0,3)];
}
const lum=x=>.2126*x[0]+.7152*x[1]+.0722*x[2];
const hue=rgb=>{
  const [r,g,b]=rgb.map(x=>x/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;
  if(!d)return 0;
  let h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;
  return (h*60+360)%360;
};
const cfg={contrast:5,saturation:8,warmth:3,grain:6,fade:2,shadowLift:7};
const norms=pixel('normal',[75,80,100],{});
assert(norms.join(',')==='75,80,100','Negative must remain neutral (identity)');
const agfaShade=pixel('agfa',[30,30,30],cfg);
assert(lum(agfaShade)>30,`AGFA should lift shadows: ${agfaShade}`);
const agfaLight=pixel('agfa',[245,245,245],cfg);
assert(lum(agfaLight)<245,`AGFA should roll off highlights: ${agfaLight}`);
assert(Math.max(...agfaLight)-Math.min(...agfaLight)<3,`AGFA whites remain neutral: ${agfaLight}`);
const ekt=pixel('ektachrome',[220,220,220],{contrast:7,saturation:14,shadowLift:2});
assert(Math.max(...ekt)-Math.min(...ekt)<3,`Ektachrome neutrals: ${ekt}`);
const pt=pixel('portra800',[46,38,33],{contrast:6,saturation:3,shadowLift:9});
assert(lum(pt)>lum([46,38,33]),`Portra shadows lifted: ${pt}`);
const bw=pixel('trix',[220,74,33],{contrast:18,saturation:-100,shadowLift:4});
assert(bw[0]===bw[1]&&bw[1]===bw[2],`Tri-X monotone: ${bw}`);
const gp=pixel('purple',[36,166,51],{contrast:5,saturation:15});
assert(gp[0]>gp[1]||gp[2]>gp[1],`Purple greens become purple: ${gp}`);
const tu=pixel('turquoise',[40,136,235],{contrast:6,saturation:12});
assert(tu[0]>tu[2]||tu[1]>tu[2],`Turquoise skies become orange/gold: ${tu}`);
const redLow=pixel('redscale',[90,125,160],{filmISO:50,fade:5});
const redHigh=pixel('redscale',[90,125,160],{filmISO:200,fade:5});
assert(redHigh[0]>=redLow[0]&&redHigh[2]<redLow[2],`Redscale responds to ISO: ${redLow} vs ${redHigh}`);
assert(Object.keys(engine.PROFILES).length===12,'Exactly 12 film profiles are present');
for(const key of Object.keys(engine.PROFILES)) {
  const lut=engine.curves(key,{contrast:5,shadowLift:6});
  for(const ch of ['r','g','b']) {
    assert(lut[ch].length===256,`Missing channel curve ${key}/${ch}`);
    for(let i=1;i<256;i++)assert(lut[ch][i]>=lut[ch][i-1],`Nonmonotonic tone curve ${key}/${ch}/${i}`);
  }
  const sv=engine.previewTables(key,{contrast:5,shadowLift:6});
  for(const ch of ['r','g','b'])assert(sv[ch].split(' ').length===17,`Preview SVG LUT ${key}/${ch}`);
}
console.log('PASS: 12 preset profiles / 12xRGB curves / 12 SVG preview tables');
console.log('PASS: neutral, shadow/highlight rolloff, Tri-X B&W, Agfa/Ektachrome/Portra, selective Purple/Turquoise, exposure-sensitive Redscale');
console.log('Samples: AGFA shadow',agfaShade,'AGFA highlight',agfaLight,'Purple green',gp,'Turquoise blue',tu,'Redscale ISO50/200',redLow,redHigh);
