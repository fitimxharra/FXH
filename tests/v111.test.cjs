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
function part(start,end){
 const from=app.indexOf(start),to=app.indexOf(end,from+start.length);
 assert.ok(from>=0&&to>from,'missing production section '+start);
 return app.slice(from,to);
}
const stocks=vm.runInNewContext(part('b=[{id:`normal`',',x=[{id:1,image:').slice(2));
const lab=part('function tr({mode:', 'function nr({label:');
test('12 selectable films render distinctly and legacy Agfa remains available',()=>{
 assert.equal(stocks.length,12);
 assert.equal(new Set(stocks.map(f=>f.id)).size,12);
 const names=stocks.map(f=>f.tone);
 assert.deepEqual(Object.keys(engine.PROFILES).sort(),Array.from(names).concat('agfa').sort());
 assert.equal(engine.VERSION.split('.')[0],html.match(/film-engine-v108\.js\?v=(\d+)/)[1]);
 const sample=Uint8ClampedArray.from([35,80,40,255,210,145,95,255,78,155,230,255,245,240,220,255]);
 const outputs={};
 for(const name of Object.keys(engine.PROFILES)){
  const bytes=new Uint8ClampedArray(sample);
  engine.processPixels(bytes,4,1,name,{contrast:4,saturation:7,warmth:3});
  assert.equal(bytes.length,sample.length);
  assert.ok([...bytes].every(x=>Number.isInteger(x)&&x>=0&&x<=255));
  outputs[name]=bytes.join(',');
 }
 assert.equal(new Set(names.map(name=>outputs[name])).size,12);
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
function actions(v,p={}){
 const render=(tag,props)=>props;
 const code=part('className:`v13Actions fxh112Actions','),ne&&(0,R.jsxs)');
 return vm.runInNewContext('({'+code+')',{v,p,N:false,R:{jsx:render,jsxs:render},LabIcon120:null,be:'save',xe:'download',fxhShare111:'share'}).children.filter(Boolean);
}
test('35mm offers Retake, Save and Download, with Share reserved for instant photos',()=>{
 const buttons=actions(false);
 assert.deepEqual(Array.from(buttons,b=>b.children[1].children),['Retake','Save','Download']);
 assert.equal(buttons[1].onClick,'save');assert.equal(buttons[2].onClick,'download');
 assert.equal(actions(true)[3].onClick,'share');
 for(const flag of ['processing121','previewOnly121']){
  assert.ok(actions(false,{[flag]:true}).slice(1).every(b=>b.disabled));
 }
 assert.match(lab,/await ge\(\d+\)/);
 for(const fn of ['be','xe','fxhShare111'])assert.match(lab.split('async function '+fn+'()')[1].split('async function')[0],/await ge\(\)/);
 assert.ok(lab.includes('navigator.canShare')&&lab.includes('fxh111ExportMatched'));
});
test('live preview skips duplicate frames and exposes video if grading fails',()=>{
 let paint,seen=[],success=true;
 const ctx={setTransform(){},drawImage(){},resetTransform(){}};
 const canvas={style:{},getContext:()=>ctx};
 const stream={videoWidth:640,videoHeight:480,offsetWidth:360,offsetHeight:240,readyState:2,currentTime:1};
 const scope={R:{jsx:(tag,props)=>props},_:{useRef:x=>({current:x??canvas}),useEffect:f=>f()},
 window:{FXHFilmV108:{applyCanvas:(c,w,h,tone)=>{seen.push(tone);return success}}},
 document:{hidden:false},performance:{now:()=>0},requestAnimationFrame:f=>{paint=f}};
 vm.runInNewContext(part('function View112(','function Gn({mode:'),scope);
 const view=scope.View112({video:{current:stream},film:{tone:'gold'},settings:{}});
 assert.equal(view.style.pointerEvents,'none');
 paint(100);assert.equal(canvas.style.opacity,1);paint(200);
 assert.deepEqual(seen,['gold']);
 stream.currentTime++;success=false;paint(300);assert.equal(canvas.style.opacity,0);
 assert.equal(seen.length,2);
});
test('UI is scoped and old unstable landscape is absent',()=>{
 assert.ok(css.includes('.filmLabV13.fxh112AnalogCompact .v13Actions') || css.includes('.filmLabV13.fxh112AnalogCompact>.fxh112Actions'));
 assert.ok(css.includes('repeat(4,minmax(0,1fr))'));
 assert.ok(!css.includes('transform:rotate('));
 assert.ok(!app.includes('fxh114ExactMockup'));
 assert.ok(!app.includes('fxh115EditPhoto'));
});
test('versioned shell, worker, film engine and cache name agree',()=>{
 const cache=sw.match(/CACHE_NAME = "fxhcam-v([^"]+)"/)[1];
 const core=vm.runInNewContext(sw.split('const CORE_ASSETS = ')[1].split(';')[0]);
 for(const path of ['app.js','film-engine-v108.js','fxh-v111-analog-compact.css']){
  const url='/assets/'+path+'?v='+cache;
  assert.ok(html.includes('"'+url+'"')&&core.includes(url),url);
 }
 const worker=app.match(/new Worker\('([^']+)'\)/)[1];
 assert.ok(core.includes(worker));
 assert.ok(fs.readFileSync(path.join(root,worker.split('?')[0]),'utf8').includes('film-engine-v108.js?v='+cache));
});
test('compact 35mm controls and actions have three columns',()=>{
 for(const name of ['labThree129','labActions129']){
  assert.ok(lab.includes(name));
  assert.match(css,new RegExp(name+'[^{}]*\\{[^{}]*grid-template-columns:repeat\\(3,minmax\\(0,1fr\\)\\)'));
 }
});
test('four stocks per row and consistent typography for adjustments and actions',()=>{
 assert.match(css,/\.filmLabFilmGrid\s*\{\s*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 for(const selector of ['.filmLabDrawer :is(button,b,span,small,label)', '.labActions129 > button > b,']){
  const i=css.lastIndexOf(selector);assert.ok(i>=0);
  assert.match(css.slice(i,css.indexOf('}',i)),/font-family:Arial,sans-serif!important;font-style:normal!important|font-family:Arial,sans-serif!important;\s+font-style:normal!important/);
 }
});
test('reselecting a stock retains adjustments and camera prop changes do not reset the Lab',()=>{
 const state={x:stocks[0],p:{},C:{},S:f=>state.x=f,w:f=>state.C=typeof f==='function'?f(state.C):f,V:()=>({contrast:0}),nt:(a,b)=>({...a,...b})};
 vm.runInNewContext(part('function I(e){if(x.id','function me(){const defaults'),state);
 state.L('contrast',22);state.I(stocks[0]);assert.equal(state.C.contrast,22);
 state.I(stocks[1]);assert.equal(state.x.id,stocks[1].id);assert.equal(state.C.contrast,0);
 assert.match(lab,/S\(n\),w\(V\(p,n\)\)\},\[p\?\.id\]/);
 assert.doesNotMatch(lab,/S\(n\),w\(V\(p,n\)\)\},\[n\]/);
 assert.match(lab,/\[unedited121,g,v,x.id,C,p\?\.filmBaked,p\?\.filmId,T,E\]/);
});
test('an alternative film uses the stored original and preserves it on save',()=>{
 const choose=part('let source=p?.original112','let e;if(selected')+'selected';
 for(const [id,original112,expected] of [['gold','raw','edited'],['trix','raw','raw'],['trix',null,'edited']]){
  assert.equal(vm.runInNewContext(choose,{p:{filmId:'gold',original112},x:{id},g:'edited'}),expected);
 }
 assert.match(lab,/fxhLabGrade109\(f,s,c,t,n,useRaw\?null:p,x,/);
 assert.match(lab,/original112:p\?\.original112/);
 assert.match(lab,/fxhSetLabPreview109\(null\)\},\[p\?\.id,g\]/);
 assert.ok(lab.includes('onClick:()=>{r(x),i(`camera`)}'));
});
test('one frozen frame drives both renders and grain is repeatable',()=>{
 const shot=part('async function Ti(t)','}catch(err){console.warn(`FXH Lab: frozen');
 assert.equal(shot.match(/fxhRawCapture111\(/g).length,1);
 assert.match(shot,/fxhRawCapture111\(e,raw,d,true\)/);
 assert.match(shot,/Si\(raw,quick,/);assert.match(shot,/Si\(raw,i,/);
 assert.match(shot,/original112:await original/);
 assert.ok(app.includes('let m=e.videoWidth?Math.max(1,Number(Zr)||1):1'));
 const bytes=new Uint8ClampedArray(256).fill(128);
 const render=()=>{const data=bytes.slice();engine.finish112(data,8,8,'gold',20);return data};
 assert.notDeepEqual(render(),bytes);assert.deepEqual(render(),render());
});
test('frozen selfie frame is not mirrored twice',()=>{
 assert.ok(app.includes('ue===`user`&&!!e.videoWidth&&(a.translate(o,0),a.scale(-1,1))'));
 assert.ok(app.includes('if(ue===`user`){ctx.translate(w,0);ctx.scale(-1,1)}'));
});
