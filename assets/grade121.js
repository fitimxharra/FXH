importScripts('/assets/film-engine-v108.js?v=137-stability-20261221');
self.onmessage=({data:{frame,tone,settings}})=>{
  const {data,width,height}=frame;
  self.FXHFilmV108.processPixels(data,width,height,tone,settings);
  self.FXHFilmV108.finish112(data,width,height,tone,settings.grain);
  self.postMessage(frame,[data.buffer]);
};