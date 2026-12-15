// Classic worker so MediaPipe's vendored WASM loader can use importScripts.
let tracker;
self.onmessage = async ({data})=>{
 const {id,bitmap,stamp}=data;
 try{
  if(data.type==="start"){
   const base=new URL("./assets/vision/",self.location.href);
   const {FaceLandmarker,FilesetResolver}=await import(new URL("vision_bundle.mjs",base).href);
   const files=await FilesetResolver.forVisionTasks(new URL("wasm",base).href);
   tracker=await FaceLandmarker.createFromOptions(files,{
    canvas:new OffscreenCanvas(1,1),
    baseOptions:{modelAssetPath:new URL("models/face_landmarker.task",base).href,delegate:"CPU"},
    runningMode:"VIDEO",numFaces:1,minFaceDetectionConfidence:.42,minFacePresenceConfidence:.42,
    outputFacialTransformationMatrixes:true,outputFaceBlendshapes:true
   });
   self.postMessage({id,ready:true});
  }else{
   const r=tracker.detectForVideo(bitmap,stamp);
   const lm=r.faceLandmarks?.[0],mat=r.facialTransformationMatrixes?.[0]?.data;
   const jaw=r.faceBlendshapes?.[0]?.categories?.find(c=>c.categoryName==="jawOpen")?.score||0;
   self.postMessage({id,lm,mat,jaw});
  }
 }catch(e){self.postMessage({id,error:e.message||String(e)});}
 finally{bitmap?.close();}
};
