const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const app=read('assets/app.js'),engine=read('assets/film-engine-v108.js'),worker=read('assets/grade121.js');
const part=(a,b)=>{const start=app.indexOf(a),end=app.indexOf(b,start);assert.ok(start>=0&&end>start);return app.slice(start,end)};
const ctx={console,self:null,importScripts(){},window:{},Uint8ClampedArray};ctx.self=ctx;
vm.createContext(ctx);vm.runInContext(engine,ctx);ctx.FXHFilmV108=ctx.window.FXHFilmV108;
vm.runInContext(worker,ctx);vm.runInContext(part('const toneKeys112=', 'function tr({mode'),ctx);
const films=vm.runInContext(part('b=[{id:`normal`',',x=[{id:1,image:' ).slice(2),ctx);
test('12 camera films, worker, fallback and unadjusted Lab agree on identical inputs',()=>{
 const colors=new Set();
 for(const film of films){
  const src=Uint8ClampedArray.from({length:64*48*4},(_,i)=>i%4===3?255:(i*31+Math.floor(i/53)*107)%256);
  const frame={data:src.slice(),width:64,height:48};
  let result;ctx.postMessage=x=>result=x.data;
  ctx.onmessage({data:{frame,tone:film.tone,settings:film.settings}});
  const canvas={getImageData:()=>({...frame,data:src.slice()}),putImageData:x=>assert.deepEqual(x.data,result)};
  assert.ok(ctx.FXHFilmV108.applyCanvas(canvas,64,48,film.tone,film.settings));
  ctx.fxhLabGrade109(canvas,0,0,64,48,null,film,{...film.settings,contrast:0,saturation:0,warmth:0});
  colors.add(Buffer.from(result).toString('base64'));
  if(film.tone==='trix')for(let i=0;i<result.length;i+=4){assert.equal(result[i],result[i+1]);assert.equal(result[i],result[i+2])}
 }
 assert.equal(colors.size,12);
});
test('portrait and landscape center crop, front camera mirrored once, zoom uses same source',()=>{
 const scope={};vm.runInNewContext(part('function fxhRawCapture111','ne.current=Si'),scope);
 for(const [width,height] of [[1500,1000],[1000,1500]])for(const ue of ['user','environment'])for(const Zr of [1,2]){
 let flips=0,draws=0;Object.assign(scope,{ue,Zr});
 const c={save(){},restore(){},translate(){},scale(x){assert.equal(x,-1);flips++},fillRect(){},drawImage(v,x,y,w,h){draws++;assert.equal(x+w/2,960);assert.equal(y+h/2,540);assert.equal(h,1080/Zr);assert.ok(Math.abs(w/h-width/height)<1e-6)}};
 scope.fxhRawCapture111({videoWidth:1920,videoHeight:1080},{width,height,getContext:()=>c},.94,true);
 assert.equal(flips,+(ue==='user'));assert.equal(draws,1);
 }
});
test('gallery waits for storage and deletes only the specified record',async()=>{
 const writes=[],deleted=[],db=new Map(),scope={N:new Map(),P:x=>x.id,ce:async()=>db,Blob,navigator:{},console:{warn(){}},se:null,fxhChain:Promise.resolve(),fxhPersist:false,fxhTx:async(d,op)=>{op({put:x=>writes.push(x.id),delete:x=>deleted.push(x)})}};
 vm.runInNewContext(part('async function removePhoto137','var pe=`fxhcam-profile`'),scope);
 assert.equal(await scope.fe([{id:'a'}]),true);assert.deepEqual(writes,['a']);assert.deepEqual(deleted,[]);
 await scope.removePhoto137('a');assert.deepEqual(deleted,['a']);
 scope.fxhTx=async()=>{throw Error('quota')};assert.equal(await scope.fe([{id:'b'}]),false);assert.equal(scope.N.has('b'),false);
});
test('service worker and HTML use the same film and app versions',()=>{
 const sw=read('sw.js');for(const m of read('index.html').matchAll(/src="(\/assets\/[^"]+\.js\?[^"]+)"/g))assert.ok(sw.includes(m[1]));
 assert.ok(sw.includes(worker.split("'")[1]));assert.ok(sw.includes('/assets/grade121.js?v=137'));
});
test('release access boundaries leave export and one film available after 72 hours',()=>{
 const {cameraAccess}=require('../assets/access-policy.cjs');
 const start=Date.UTC(2027,0,1);
 const at=(ms,paid=false)=>cameraAccess({trialStartedAt:start,now:start+ms,lifetimeVerified:paid});
 const end=72*3600000;
 assert.equal(at(0).plan,'trial');assert.equal(at(end-1).films,'all');
 assert.equal(at(end).plan,'free');assert.deepEqual(at(end).films,['normal']);
 assert.equal(at(end).polaroid,false);assert.equal(at(end).vhs,false);
 assert.ok(at(end).analog&&at(end).gallery&&at(end).export);
 assert.equal(at(end,true).plan,'lifetime');assert.equal(at(end,true).vhs,true);
 assert.equal(at(end,'true').plan,'free');assert.equal(at(-1).plan,'free');
});