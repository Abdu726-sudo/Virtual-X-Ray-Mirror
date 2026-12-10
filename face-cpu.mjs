// A pure CPU fallback for browsers where MediaPipe can't read video without WebGL.
let setup;
export function prepareCpuFace(){
 if(!setup)setup=(async()=>{
  if(!window.faceapi){
   const script=document.createElement("script");
   script.src=new URL("./assets/face-cpu/face-api.min.js",import.meta.url);
   await new Promise((resolve,reject)=>{
    script.onload=resolve;script.onerror=()=>reject(Error("Compatibility face library failed to load."));document.head.append(script);
   });
  }
  const api=window.faceapi;
  if(!api?.tf)throw Error("Compatibility face backend is not available.");
  await api.tf.setBackend("cpu");await api.tf.ready();
  const models=new URL("./assets/face-cpu/models/",import.meta.url).href.replace(/\/$/,"");
  await Promise.all([api.nets.tinyFaceDetector.loadFromUri(models),api.nets.faceLandmark68TinyNet.loadFromUri(models)]);
  const options=new api.TinyFaceDetectorOptions({inputSize:224,scoreThreshold:.40});
  return async video=>{
   const fit=await api.detectSingleFace(video,options).withFaceLandmarks(true);
   if(!fit)return null;
   const p=fit.landmarks.positions,W=video.videoWidth,H=video.videoHeight;
   if(p.length!==68||!W||!H)return null;
   const l=[];
   const ids={33:36,263:45,133:39,362:42,1:30,2:33,168:27,152:8,234:1,454:15,61:48,291:54};
   for(const [a,b] of Object.entries(ids))l[a]={x:p[b].x/W,y:p[b].y/H,z:0};
   const jaw=Math.max(0,Math.min(1,Math.hypot(p[66].x-p[62].x,p[66].y-p[62].y)/Math.max(1,Math.hypot(p[54].x-p[48].x,p[54].y-p[48].y))*.95));
   return {landmarks:l,jaw};
  };
 })().catch(e=>{setup=null;throw e;});
 return setup;
}
