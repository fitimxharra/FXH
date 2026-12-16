'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {test}=require('node:test');
const path=require('node:path');
const root=path.join(__dirname,'..');
const app=fs.readFileSync(path.join(root,'assets/app.js'),'utf8');
const engineSrc=fs.readFileSync(path.join(root,'assets/film-engine-v108.js'),'utf8');
const css=fs.readFileSync(path.join(root,'assets/fxh-v111-analog-compact.css'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const win={};
vm.runInNewContext(engineSrc,{window:win,console,Uint8Array,Math,Number,Map,Object,Array,Math,Uint8ClampedArray},{timeout:2000});
const engine=win.FXHFilmV108;
test('v111 has exactly 12 working film profiles',()=>{
 assert.equal(Object.keys(engine.PROFILES).length,12);
 assert.equal(engine.VERSION,'111.0');
 const sample=Uint8ClampedArray.from([35,80,40,255,210,145,95,255,78,155,230,255,245,240,220,255]);
 const outputs={};
 for(const name of Object.keys(engine.PROFILES)){
  const bytes=new Uint8ClampedArray(sample);
  engine.processPixels(bytes,4,1,name,{contrast:4,saturation:7,warmth:3});
  assert.equal(bytes.length,sample.length);
  assert.ok([...bytes].every(x=>Number.isInteger(x)&&x>=0&&x<=255));
  outputs[name]=bytes.join(',');
 }
 assert.ok(Object.keys(outputs).length===12);
 const bw=new Uint8ClampedArray(sample);engine.processPixels(bw,4,1,'trix',{});
 for(let i=0;i<bw.length;i+=4)assert.ok(bw[i]===bw[i+1]&&bw[i+1]===bw[i+2]);
 assert.notEqual(outputs.gold,outputs.agfa);
 assert.notEqual(outputs.phoenix,outputs.portra800);
 assert.notEqual(outputs.aerochrome,outputs.turquoise);
});
test('legacy photos still resolve retired stock names',()=>{
 assert.equal(engine.resolveTone('fuji'),'portra800');
 assert.equal(engine.resolveTone('ektachrome'),'gold');
});
test('Lab offers four export actions using one export renderer',()=>{
 assert.ok(app.includes('async function fxhShare111'));
 assert.ok(app.includes('await ge()'));
 assert.ok(app.includes('await ge(1200)'));
 assert.ok(app.includes('navigator.canShare'));
 assert.ok(app.includes('children:`Share`'));
 assert.ok(app.includes('fxh111ExportMatched'));
});
test('35MM live preview uses same capture rendering and has video fallback',()=>{
 assert.ok(app.includes('fxhRawCapture111(e,raw,d,true);Si(raw,i,!1)'));
 assert.ok(!app.includes('className:`fxh111LiveCanvas`'));
 assert.ok(!app.includes('frame=requestAnimationFrame(tick)'));
 assert.ok(app.includes('fxhRawShot111=raw.toDataURL(`image/jpeg`,d)'));
 assert.ok(css.includes('data-ready="true"'));
 assert.ok(css.includes('pointer-events:none'));
});
test('UI is scoped and old unstable landscape is absent',()=>{
 assert.ok(css.includes('.filmLabV13.fxh112AnalogCompact .v13Actions') || css.includes('.filmLabV13.fxh112AnalogCompact>.fxh112Actions'));
 assert.ok(css.includes('repeat(4,minmax(0,1fr))'));
 assert.ok(!css.includes('transform:rotate('));
 assert.ok(!app.includes('fxh114ExactMockup'));
 assert.ok(!app.includes('fxh115EditPhoto'));
});
test('cache keys and index references agree',()=>{
 const appFile='/assets/app.js?v=111-framefast-20261216';
 const colorFile='/assets/film-engine-v108.js?v=111-release-20261215';
 const uiFile='/assets/fxh-v111-analog-compact.css?v=111-framefast-20261216';
 for(const asset of [appFile,colorFile,uiFile]){assert.ok(html.includes(asset));assert.ok(sw.includes(asset));}
 assert.ok(sw.includes('fxhcam-v111-framefast-20261216'));
});

test('final release UI stays compact with four full-width, unclipped actions',()=>{
 assert.ok(app.includes('fxh112Actions'));
 assert.ok(app.includes('fxh112AnalogCompact'));
 assert.ok(css.includes('.filmLabV13.fxh112AnalogCompact>.fxh112Actions'));
 assert.ok(css.includes('grid-template-columns:repeat(4,minmax(0,1fr))'));
 assert.ok(css.includes('fxh112Actions>button:nth-child(4)'));
 assert.ok(app.includes('i(`filmLab`),te.current=!1},0)'));
});

test('four compact Lab actions and four film stocks per row share 35mm font',()=>{
 const section=css.slice(css.indexOf('/* FXH CAM v111.1:'));
 assert.ok(section.includes('grid-template-columns:repeat(4,minmax(0,1fr))'));
 assert.ok(section.includes('.filmLabDrawer .filmLabFilmGrid'));
 assert.ok(section.includes('"Barlow Condensed","Oswald",sans-serif'));
 assert.ok(section.includes('font-style:normal!important'));
});

test('Lab selection and sliders do not reset when the camera film prop changes',()=>{
 assert.ok(app.includes('(0,_.useEffect)(()=>{S(n),w(V(p,n))},[p?.id])'));
 assert.ok(!app.includes('(0,_.useEffect)(()=>{S(n),w(V(p,n))},[n])'));
 assert.ok(app.includes('function I(e){S(e);w(V(p,e));}'));
 assert.ok(app.includes('function L(e,t){w(n=>nt(n,{[e]:t}))}'));
 assert.ok(app.includes('},[g,v,x.id,C,p?.filmBaked,p?.filmId,T,E])'));
});

test('Lab stock selection persists locally and uses unfiltered source for alternative film',()=>{
 const initial=app.indexOf('const fxh111RawShots=new Map();');
 const camera=app.indexOf('function Gn({mode:e');
 const lab=app.indexOf('function tr({mode:e');
 assert.ok(initial>=0 && initial<camera && camera<lab,'raw photo cache must be shared by Camera and Lab');
 assert.ok(app.includes('function I(e){S(e);w(V(p,e));}'),'Film changes must not reset Lab via global state');
 assert.ok(!app.includes('function I(e){S(e),r(e),w(e.settings||{})}'));
 assert.ok(app.includes('useRaw=!!source&&x.id!==p?.filmId'));
 assert.ok(app.includes('fxhLabGrade109(f,s,c,t,n,useRaw?null:p,x,C)'));
 assert.ok(app.includes('fxh111RawShots.set(c.id,fxhRawShot111)'));
 assert.ok(app.includes('fxhRawCapture111(e,raw,d,true);Si(raw,i,!1)'));
 assert.ok(app.includes('fxhSetLabPreview109(null)},[p?.id,g])'));
 assert.ok(!app.includes('fxhSetLabPreview109(null);const timer'));
 assert.ok(app.includes('onClick:()=>{r(x),i(\`camera\`)}'));
});

test('one immutable frame, fast video preview, and stable grain',()=>{
 const shot=app.slice(app.indexOf('async function Ti(t)'),app.indexOf('function Ei(e,t,n,r,i)',app.indexOf('async function Ti(t)')));
 assert.ok(shot.includes('fxhRawCapture111(e,raw,d,true);Si(raw,i,!1)'));
 assert.ok(shot.includes('fxhRawShot111=raw.toDataURL(`image/jpeg`,d)'));
 assert.ok(app.includes('let m=e.videoWidth?Math.max(1,Number(Zr)||1):1'));
 assert.ok(!app.includes('className:`fxh111LiveCanvas`'));
 assert.ok(!app.includes('previous=now+135'));
 assert.ok(app.includes('Math.imul(e+1,1664525)'));
 assert.ok(css.includes('.fxh111LiveCanvas{display:none!important}'));
});

test('frozen selfie frame is not mirrored twice',()=>{
 assert.ok(app.includes('ue===`user`&&!!e.videoWidth&&(a.translate(o,0),a.scale(-1,1))'));
 assert.ok(app.includes('if(ue===`user`){ctx.translate(w,0);ctx.scale(-1,1)}'));
});
