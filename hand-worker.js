// Local WASM hand inference. Worker isolation keeps the UI and face tracker independent.
const base=new URL("./assets/hand-wasm/",self.location.href);
let detector;
self.onmessage=async ({data})=>{
 try{
  if(data.type==="start"){
   importScripts(...["tf.min.js","tf-backend-wasm.min.js","hand-pose-detection.min.js"].map(f=>new URL(f,base).href));
   tf.wasm.setWasmPaths(base.href);
   tf.wasm.setThreadsCount(1);
   if(!await tf.setBackend("wasm"))throw Error("Could not start the WASM backend");
   await tf.ready();
   detector=await handPoseDetection.createDetector(handPoseDetection.SupportedModels.MediaPipeHands,{
    runtime:"tfjs",modelType:"lite",maxHands:2,
    detectorModelUrl:new URL("detector/model.json",base).href,
    landmarkModelUrl:new URL("landmark/model.json",base).href,
   });
   self.postMessage({type:"ready"});return;
  }
  if(data.type==="reset"){detector?.reset();return;}
  if(data.type!=="frame"||!detector)return;
  const {frame}=data;
  // A cropped retry is isolated from the normal full-frame tracker state.
  if(data.region)detector.reset();
  let result;
  try{result=await detector.estimateHands(frame,{flipHorizontal:false});}
  finally{if(data.region)detector.reset();}
  self.postMessage({type:"hands",hands:result.map(h=>({
   side:h.handedness,
   points:h.keypoints.map((p,i)=>{
    const world=h.keypoints3D?.[i];
    return {x:p.x/frame.width,y:p.y/frame.height,z:(world?.z||0)*1.8,wx:world?.x,wy:world?.y,wz:world?.z};
   })
  })).filter(h=>h.points.length===21)});
 }catch(error){self.postMessage({type:"error",message:error.message||String(error)});}
};
