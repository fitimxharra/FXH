'use strict';
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const artifact=path.join(root,'test-results');
fs.mkdirSync(artifact,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.wav':'audio/wav'};
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 res.setHeader('Date','Tue, 15 Dec 2026 12:00:00 GMT');
 if(pathname==='/__seed'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><title>Fixture setup</title>');}
 if(pathname==='/beta-status.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({active:true,expires_at:'2027-01-01T00:00:00+01:00'}));}
 const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end('Not found');}
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
async function dismiss(page){
 await page.locator('#fxhWelcomeV98 .fxh-welcome-continue').waitFor({state:'visible',timeout:12000});
 await page.locator('#fxhWelcomeV98 .fxh-welcome-continue').click();
}
async function readRecord(page){
 return page.evaluate(()=>new Promise((resolve,reject)=>{
  const q=indexedDB.open('fxhcam',1);q.onerror=()=>reject(q.error);
  q.onsuccess=()=>{const db=q.result;const r=db.transaction('shots').objectStore('shots').get('v111-fixture');
    r.onerror=()=>{db.close();reject(r.error)};r.onsuccess=async()=>{const item=r.result;db.close();try{resolve({liked:item.liked,developed:item.developed,original:item.originalImageBlob?.size||0,bytes:Array.from(new Uint8Array(await item.imageBlob.arrayBuffer()))});}catch(err){reject(err)}};
  };
 }));
}
async function run(type,name,width,height,base){
 const browser=await type.launch({headless:true});
 const context=await browser.newContext({viewport:{width,height},acceptDownloads:true});
 const page=await context.newPage();const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(name+' pageerror: '+e.message);});
 page.on('console',msg=>{if(msg.type()==='error'||msg.type()==='warning')console.log(name+' '+msg.type()+': '+msg.text());});
 await page.clock.setFixedTime(new Date('2026-12-15T12:00:00Z'));
 await page.addInitScript(()=>{
  localStorage.setItem('fxhcam:betaIntroSeen:v2','1');
  Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>!!files?.length});
  Object.defineProperty(navigator,'share',{configurable:true,value:async ({files})=>{
    if(!navigator.userActivation?.isActive && navigator.userActivation)throw Error('No transient user activation');
    window.__shared=Array.from(new Uint8Array(await files[0].arrayBuffer()));
  }});
 });
 try{
  await page.goto(base+'/__seed');
  await page.evaluate(async()=>{
   const canvas=document.createElement('canvas');canvas.width=480;canvas.height=320;const ctx=canvas.getContext('2d');
   ctx.fillStyle='#b87741';ctx.fillRect(0,0,240,320);ctx.fillStyle='#338abb';ctx.fillRect(240,0,240,320);
   const image=canvas.toDataURL('image/jpeg',.94);
   if(!image.startsWith('data:image/jpeg;'))throw Error('Fixture JPEG encoding failed');
   await new Promise((resolve,reject)=>{
    const q=indexedDB.open('fxhcam',1);q.onerror=()=>reject(q.error);
    q.onupgradeneeded=()=>q.result.createObjectStore('shots',{keyPath:'id'});
    q.onsuccess=()=>{const db=q.result,tx=db.transaction('shots','readwrite');
      const put=tx.objectStore('shots').put({id:'v111-fixture',createdAt:Date.now(),image,type:'analog',film:'Gold',filmId:'gold',filmTone:'gold',filmName:'Gold',filmBaked:true,camera:'Canon AE-1',liked:true,aspect:'35mm',settings:{}});
      put.onerror=()=>reject(Error('Fixture put: '+(put.error?.message||'unknown')));
      tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>{db.close();reject(Error('Fixture transaction aborted: '+(tx.error?.message||'unknown')))};
    };
   });
  });
  await page.goto(base);await dismiss(page);
  await page.getByRole('button',{name:'GALLERY',exact:true}).click();
  const fixture=page.locator('[data-shot-id="v111-fixture"]');await fixture.waitFor({state:'visible'});await fixture.click();
  await page.locator('.filmLabV13').waitFor({state:'visible'});
  const actions=page.locator('.v13Actions');
  await actions.getByRole('button',{name:'Share',exact:true}).waitFor();
  await page.waitForFunction(()=>{const b=[...document.querySelectorAll('.v13Actions button')].find(x=>x.textContent.includes('Share'));return b&&!b.disabled;},null,{timeout:20000});
  const bounds=await actions.locator('button').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height};}));
  assert.equal(bounds.length,4);for(const b of bounds){assert.ok(b.left>=-1&&b.right<=width+1,'action outside viewport');assert.ok(b.height>=40,'touch target too small');}
  await page.locator('.v13Preview.fxh111ExportMatched').waitFor();
  const expected=await page.locator('.v13PhotoBox img').evaluate(async img=>Array.from(new Uint8Array(await (await fetch(img.src)).arrayBuffer())));
  await page.screenshot({path:path.join(artifact,name+'-lab.png'),fullPage:true});
  await actions.getByRole('button',{name:'Share',exact:true}).click();await page.waitForFunction(()=>!!window.__shared);
  assert.deepEqual(await page.evaluate(()=>window.__shared),expected);
  const downloadPromise=page.waitForEvent('download',{timeout:15000});
  await actions.getByRole('button',{name:'Download',exact:true}).click();
  const download=await downloadPromise;const downloaded=path.join(artifact,name+'.jpg');await download.saveAs(downloaded);
  assert.deepEqual(Array.from(fs.readFileSync(downloaded)),expected);
  await actions.getByRole('button',{name:'Save',exact:true}).click();
  await page.locator('.galleryScreen').waitFor();
  const record=await readRecord(page);assert.equal(record.liked,true);assert.equal(record.developed,true);assert.ok(record.original>0);assert.deepEqual(record.bytes,expected);
  await page.reload();await dismiss(page);await page.getByRole('button',{name:'GALLERY',exact:true}).click();await page.locator('[data-shot-id="v111-fixture"]').waitFor();
  const after=await readRecord(page);assert.deepEqual(after.bytes,expected);assert.equal(after.liked,true);
  await page.evaluate(async()=>{await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Service worker not ready')),20000))]);});
  await page.reload();await dismiss(page);
  assert.ok(await page.evaluate(()=>!!navigator.serviceWorker.controller),'service worker must control reloaded page');
  await context.setOffline(true);await page.reload();await dismiss(page);
  await page.getByRole('button',{name:'GALLERY',exact:true}).click();await page.locator('[data-shot-id="v111-fixture"]').waitFor();
  assert.deepEqual(errors,[]);
  console.log(name+': Lab, JPEG equality, share mock, download, IndexedDB and offline smoke test passed');
 }catch(err){console.error(name+' failure screen: '+(await page.locator('body').innerText().catch(()=>'' )).slice(0,2000));console.error('Page errors: '+JSON.stringify(errors));await page.screenshot({path:path.join(artifact,name+'-failure.png'),fullPage:true}).catch(()=>{});throw err;}
 finally{await context.close();await browser.close();}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{const outcomes=await Promise.allSettled([run(chromium,'chromium-320',320,568,base),run(webkit,'webkit-360',360,640,base)]);for(const outcome of outcomes)if(outcome.status==='rejected'){console.error(outcome.reason);process.exitCode=1;}}
 finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
