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
 assert.equal(engine.VERSION,'111.1');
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
 assert.ok(app.includes('await ge(0,true)'));
 assert.ok(app.includes('fxhReady111.blob'));
 assert.ok(app.includes('navigator.canShare'));
 assert.ok(app.includes('children:`Share`'));
 assert.ok(app.includes('fxh111ExportMatched'));
});
test('35MM live preview uses same capture rendering and has video fallback',()=>{
 assert.ok(app.includes('ne.current?.(video,canvas,false)'));
 assert.ok(app.includes('fxh111LiveCanvas'));
 assert.ok(app.includes('canvas.dataset.ready=`false`'));
 assert.ok(app.includes('if(I||L||!F)return'));
 assert.ok(css.includes('data-ready="true"'));
 assert.ok(css.includes('pointer-events:none'));
});
test('UI is scoped and old unstable landscape is absent',()=>{
 assert.ok(css.includes('.filmLabV13.fxh112AnalogCompact .v13Actions'));
 assert.ok(css.includes('repeat(4,minmax(0,1fr))'));
 assert.ok(!css.includes('transform:rotate('));
 assert.ok(!app.includes('fxh114ExactMockup'));
 assert.ok(!app.includes('fxh115EditPhoto'));
});
test('cache keys and index references agree',()=>{
 const appFile='/assets/app.js?v=1111-app-r2-20261215';
 const colorFile='/assets/film-engine-v108.js?v=1111-film-20261215';
 const uiFile='/assets/fxh-v111-analog-compact.css?v=1111-ui-20261215';
 for(const asset of [appFile,colorFile,uiFile]){assert.ok(html.includes(asset));assert.ok(sw.includes(asset));}
 assert.ok(sw.includes('fxhcam-v1111-stability-r2-20261215'));
});

test('all 12 films differ on a diverse deterministic RGB fixture and preserve alpha',()=>{
 const sample=[];
 for(let r=0;r<=255;r+=51)for(let g=0;g<=255;g+=51)for(let b=0;b<=255;b+=51)sample.push(r,g,b,173);
 const results=new Set();
 for(const name of Object.keys(engine.PROFILES)){
  const a=Uint8ClampedArray.from(sample),b=Uint8ClampedArray.from(sample);
  engine.processPixels(a,216,1,name,{});engine.processPixels(b,216,1,name,{});
  assert.deepEqual(a,b);for(let i=3;i<a.length;i+=4)assert.equal(a[i],173);
  results.add(a.join(','));
 }
 assert.equal(results.size,12);
});
test('versioned worker preserves other caches and waits for safe activation',()=>{
 assert.ok(sw.includes('key.startsWith("fxhcam-")'));
 assert.ok(!sw.includes('self.skipWaiting()'));
 assert.ok(!sw.includes('ignoreSearch: true'));
 assert.ok(sw.includes('await caches.delete(CACHE_NAME)'));
 assert.ok(sw.includes('const REQUIRED'));
});
test('prepared file is passed directly to native share and Gallery save is awaited',()=>{
 const share=app.slice(app.indexOf('async function fxhShare111'),app.indexOf('return(0,R.jsxs)(`section`,{className:`filmLabV13 hasAnalogHeader fxh112AnalogCompact`'));
 assert.ok(share.includes('await navigator.share({files:[file]'));
 assert.ok(!share.includes('await ge('));
 assert.ok(app.includes('await s({...p'));
 assert.ok(app.includes('await fxhTx(db,store=>store.put(record))'));
 assert.ok(app.includes('originalImageBlob'));
});

test('final release UI stays compact with four full-width, unclipped actions',()=>{
 assert.ok(app.includes('fxh112Actions'));
 assert.ok(app.includes('fxh112AnalogCompact'));
 assert.ok(css.includes('.filmLabV13.fxh112AnalogCompact>.fxh112Actions'));
 assert.ok(css.includes('grid-template-columns:repeat(2,minmax(0,1fr))'));
 assert.ok(css.includes('fxh112Actions>button:nth-child(4)'));
 assert.ok(app.includes('i(`filmLab`),te.current=!1},0)'));
});

test('Lab actions have stable accessible names and Gallery deletes are explicit',()=>{
 for(const label of ['Retake','Save','Download','Share'])assert.ok(app.includes('"aria-label":`'+label+'`'));
 assert.ok(app.includes('"data-shot-id":e.id'));
 assert.ok(app.includes('await fxhTx(db,store=>store.delete(e))'));
 assert.ok(!app.includes('i=r.filter(e=>!n.has(e))'));
});
