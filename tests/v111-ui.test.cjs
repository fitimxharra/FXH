'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium }=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const devices=[[320,568],[360,640],[390,844],[568,320],[844,390]];
  for(const [width,height] of devices){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
   const html='<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="root"><div class="app"><div class="phone" style="width:100vw;height:100dvh;max-width:100%;position:relative;overflow:hidden"><section class="filmLabV13 hasAnalogHeader fxh112AnalogCompact" style="position:absolute;inset:0 0 58px;display:block"><header class="analog-page-header"><div class="analog-brand-top"><button class="analog-fxh">FXH CAM</button><div class="analog-brand-actions"><button class="analog-user"><span class="analog-user-mark">FC</span><span class="analog-user-name">FXH Creator</span></button></div></div></header><div class="fxh112LabRibbon"><span class="fxh112RibbonDot"></span><b>FXH FILM LAB</b><span>EDIT YOUR SHOT</span></div><div class="v13Preview fxh111ExportMatched"><div class="v13PhotoBox"><img alt="photo" src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27600%27 height=%27400%27%3E%3Crect width=%27600%27 height=%27400%27 fill=%27%235d4c2d%27/%3E%3C/svg%3E"></div></div><div class="filmLabDock fxh112Dock"><button><span>Film</span><b>Gold 200</b></button><button><span>Frame</span><b>None</b></button><button><span>Tone</span><b>Contrast</b></button><button><span>Look</span><b>Fade</b></button></div><div class="v13Actions fxh112Actions"><button><b>Retake</b><small>Shoot again</small></button><button><b>Save</b><small>To app gallery</small></button><button><b>Download</b><small>To phone gallery</small></button><button><b>Share</b><small>Send photo</small></button></div></section><div class="bottomNav" style="height:58px;position:absolute;left:0;bottom:0;right:0;background:#060807;z-index:300"></div></div></div></div></body></html>';
   await page.setContent(html);
   await page.addStyleTag({path:path.join(__dirname,'..','assets','index.css')});
   await page.addStyleTag({path:path.join(__dirname,'..','assets','fxh-v111-analog-compact.css')});
   const result=await page.evaluate(()=>{
    const rect=e=>{const r=e.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
    const shell=document.querySelector('.filmLabV13');
    const actions=document.querySelector('.fxh112Actions'),dock=document.querySelector('.fxh112Dock');
    return{screen:window.innerWidth,actions:rect(actions),dock:rect(dock),buttons:[...actions.querySelectorAll('button')].map(rect),dockButtons:[...dock.querySelectorAll('button')].map(rect),grid:getComputedStyle(actions).gridTemplateColumns,shell:rect(shell),shellScrollWidth:shell.scrollWidth,shellClientWidth:shell.clientWidth};
   });
   assert.equal(result.buttons.length,4);
   assert.ok(result.actions.width>0,JSON.stringify(result));
   assert.ok(result.shellScrollWidth<=result.shellClientWidth+3,'horizontal shell overflow '+width+': '+JSON.stringify(result));
   for(const b of [...result.buttons,...result.dockButtons]){
    assert.ok(b.width>45,'too narrow '+width+': '+JSON.stringify(result));
    assert.ok(b.left>=result.shell.left-3&&b.right<=result.shell.right+3,'button clipped '+width+': '+JSON.stringify(result));
   }
   assert.ok(result.actions.top>=result.dock.bottom-3,'actions overlap dock '+width+': '+JSON.stringify(result));
   if(width<height)assert.ok(result.buttons[2].top>=result.buttons[0].bottom-3,'portrait rows overlap '+width+': '+JSON.stringify(result));
   await page.screenshot({path:'/tmp/fxh-v111-'+width+'x'+height+'.png'});
   console.log('PASS UI layout '+width+'x'+height,result.grid);
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
