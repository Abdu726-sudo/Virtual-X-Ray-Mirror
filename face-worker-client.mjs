export async function prepareFaceWorker(){
 if(typeof Worker!=="function"||typeof OffscreenCanvas!=="function"||typeof createImageBitmap!=="function")
  throw Error("Background face tracking is unavailable");
 const worker=new Worker(new URL("./face-worker.js?v=20261215-camera",import.meta.url));
 let pending=null,id=0,closed=false;
 function answer(error,data){
  if(!pending)return;
  const p=pending;pending=null;clearTimeout(p.timer);
  if(error)p.reject(error);else p.resolve(data);
 }
 worker.onmessage=({data})=>{if(data.id===pending?.id)answer(data.error?Error(data.error):null,data);};
 worker.onerror=e=>answer(Error(e.message||"Face worker failed"));
 function close(){closed=true;worker.terminate();answer(Error("Face worker closed"));}
 function ask(data,transfer,limit){
  return new Promise((resolve,reject)=>{
   if(closed||pending){reject(Error("Face worker unavailable"));return;}
   const stamp=++id;
   const timer=setTimeout(()=>answer(Error("Face worker timed out")),limit);
   pending={id:stamp,resolve,reject,timer};
   try{worker.postMessage({id:stamp,...data},transfer);}
   catch(error){answer(error);}
  });
 }
 try{await ask({type:"start"},[],18000);}
 catch(error){close();throw error;}
 return {close,async detect(video,stamp){
  const bitmap=await createImageBitmap(video);
  try{return await ask({type:"frame",bitmap,stamp},[bitmap],2500);}
  finally{bitmap.close();}
 }};
}
