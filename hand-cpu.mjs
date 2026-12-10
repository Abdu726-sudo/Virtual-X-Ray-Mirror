export async function prepareHandCPU(){
 const worker=new Worker(new URL("./hand-worker.js",import.meta.url));
 const frame=document.createElement("canvas"), ctx=frame.getContext("2d",{willReadFrequently:true});
 let waiting=null;
 const ask=(data,transfer=[],timeout=4000)=>new Promise((resolve,reject)=>{
  if(waiting){reject(Error("Hand tracker is still processing a frame"));return;}
  const timer=setTimeout(()=>{waiting=null;reject(Error("Hand tracker did not respond"));},timeout);
  waiting={resolve,reject,timer};
  try{worker.postMessage(data,transfer);}catch(error){clearTimeout(timer);waiting=null;reject(error);}
 });
 const answer=(error,value)=>{
  if(!waiting)return;
  const w=waiting;waiting=null;clearTimeout(w.timer);
  if(error)w.reject(error);else w.resolve(value);
 };
 worker.onmessage=({data})=>answer(data.type==="error"?Error(data.message):null,data);
 worker.onerror=e=>answer(Error(e.message||"Hand worker failed"));
 try{await ask({type:"start"},[],25000);}catch(e){worker.terminate();throw e;}
 return {
  async detect(video,region=null){
   const sw=region?.size??video.videoWidth,sh=region?.size??video.videoHeight;
   const s=Math.min(1,(region?320:416)/Math.max(sw,sh));
   if(!s||!video.videoWidth)return [];
   const w=Math.max(1,Math.round(sw*s)),h=Math.max(1,Math.round(sh*s));
   if(frame.width!==w||frame.height!==h){frame.width=w;frame.height=h;}
   if(region)ctx.drawImage(video,region.x,region.y,sw,sh,0,0,w,h);
   else ctx.drawImage(video,0,0,w,h);
   const pixels=ctx.getImageData(0,0,w,h);
   const hands=(await ask({type:"frame",frame:pixels,region:!!region},[pixels.data.buffer])).hands||[];
   if(!region)return hands;
   return hands.map(hand=>({...hand,points:hand.points.map(p=>({...p,
    x:(region.x+p.x*sw)/video.videoWidth,y:(region.y+p.y*sh)/video.videoHeight
   }))}));
  },
  reset(){worker.postMessage({type:"reset"});},
  close(){worker.terminate();}
 };
}
