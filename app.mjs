import {blinkPair} from './inputs.mjs';
import {handState} from './part-control.mjs';
import {mriSpread,mriPartPose,referenceHeadTracker,neutralHead} from './spatial-gestures.mjs';
import {paintHandBones} from './hand-overlay.mjs';
import {placePartLabels} from './part-labels.mjs';
const $=id=>document.getElementById(id);
const skull=$('skull'), mri=$('mri'), scan=$('scan'), slider=$('slice'), status=$('status'), video=$('video');
let open=0, show=false, sceneReady=false, drag=null, yaw=.50, pitch=.05, supportsFace=false;
const headTracker=referenceHeadTracker();let headPose=neutralHead(),targetPose=neutralHead(),poseSeen=-Infinity,headStable=false;
const fieldDead={x:.007,y:.008,yaw:.030,pitch:.028,roll:.024};
function clearHead(){headTracker.reset();targetPose=neutralHead();headPose=neutralHead();poseSeen=-Infinity;headStable=false;}
function updateHeadView(now){
 const alive=now-poseSeen<1100,target=alive?targetPose:neutralHead();
 if(!alive&&headStable){headStable=false;setHeadStatus('Face the camera to move the 3D model.');}
 const fresh={};
 for(const k of Object.keys(fieldDead)){
  const delta=target[k]-headPose[k], limit=fieldDead[k];
  fresh[k]=Math.abs(delta)<.001?target[k]:headPose[k]+delta*(Math.abs(delta)>limit*4?.43:.23);
 }
 headPose=fresh;
}
function setHeadStatus(message){if($('head-status').textContent!==message)$('head-status').textContent=message;}
function applyHead(points){
 const pose=headTracker.sample(points,video.videoWidth/(video.videoHeight||1));
 if(!pose)return false;
 poseSeen=performance.now();
 for(const k of Object.keys(fieldDead))if(Math.abs(pose[k]-targetPose[k])>=fieldDead[k])targetPose[k]=pose[k];
 if(!headStable){headStable=true;setHeadStatus('Head tracking on · Move or turn your head.');}
 return true;
}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function setSkull(next){
 if(!sceneReady)return;
 open=Math.max(0,Math.min(1,Number(next)));
 const pressed=String(open>.45), pct=Math.round(open*100)+'%';
 if(skull.getAttribute('aria-pressed')!==pressed){
  skull.setAttribute('aria-pressed',pressed);skull.textContent=open>.45?'Reassemble parts':'Separate parts';
 }
 if($('spread-output').value!==pct){$('spread-level').value=open;$('spread-output').value=pct;}
}
function setMri(next){
 show=next;scan.hidden=!show;mri.setAttribute('aria-pressed',String(show));mri.textContent=show?'Hide MRI':'Show MRI';
 if(show)updateSlice();
}
function updateSlice(){
 const i=Number(slider.value);$('index').value=(i+1)+' / 25';
 $('slice-image').src='./assets/mri-'+String(i).padStart(2,'0')+'.webp';
}
$('slice-image').onerror=()=>{ $('slice-image').alt='Reference slice could not load. Try another slice.'; };
$('slice-image').onload=()=>{ $('slice-image').alt='Sagittal slice from the ICBM152 reference brain MRI'; };
skull.onclick=()=>{spread.reset();setSkull(open>.45?0:1);};mri.onclick=()=>setMri(!show);slider.oninput=updateSlice;
$('reset').onclick=()=>{yaw=.50;pitch=.05;slider.value='12';spread.reset();clearHead();setSkull(0);updateSlice();};
const frame=$('canvas'), stage=$('stage');
const MRI_NAMES={cranium:'Skull',jaw:'Jaw',cerebrum:'Cerebrum',hindbrain:'Cerebellum & brainstem'};
const tags=Object.fromEntries(Object.entries(MRI_NAMES).map(([key,name])=>{
 const t=document.createElement('span');t.className='reference-tag';t.dataset.mriPart=key;t.textContent=name;t.hidden=true;stage.append(t);return [key,t];
}));
function labels(points){
 const coords=placePartLabels(points.map(p=>({...p,width:MRI_NAMES[p.key].length*6+18})),frame.clientWidth,frame.clientHeight);
 const active=new Set(coords.map(p=>p.key));
 for(const [k,t] of Object.entries(tags))if(!active.has(k)&&!t.hidden)t.hidden=true;
 for(const p of coords){
  const tag=tags[p.key],x=Math.round(p.x)+'px',y=Math.round(p.y)+'px';
  if(tag.style.left!==x)tag.style.left=x;if(tag.style.top!==y)tag.style.top=y;
  if(tag.hidden)tag.hidden=false;
 }
}
setMri(true);
frame.onpointerdown=e=>{
 if(!sceneReady)return;
 drag={x:e.clientX,y:e.clientY};frame.setPointerCapture(e.pointerId);
};
frame.onpointermove=e=>{
 if(!drag)return;
 yaw+=(e.clientX-drag.x)*.009;pitch+= (e.clientY-drag.y)*.007;
 drag={x:e.clientX,y:e.clientY};
};
frame.onpointerup=frame.onpointercancel=frame.onlostpointercapture=()=>{drag=null;};
async function model(){
 const THREE=await import('./assets/three.js');
 const response=await Promise.all(['anatomy.json','anatomy.bin'].map(n=>fetch('./assets/'+n)));
 if(response.some(r=>!r.ok))throw Error('Anatomy assets not available');
 const [meta,bin]=await Promise.all([response[0].json(),response[1].arrayBuffer()]);
 const scene=new THREE.Scene(), root=new THREE.Group();
 scene.add(root);
 const camera=new THREE.PerspectiveCamera(43,1,.1,300);camera.position.z=57;
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});supportsFace=true;
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));
 frame.append(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xf2f7ff,0x515477,2.4));
 const key=new THREE.DirectionalLight(0xffffff,2.5);key.position.set(10,20,25);scene.add(key);
 const fill=new THREE.DirectionalLight(0x81cfff,2);fill.position.set(-14,-7,-18);scene.add(fill);
 const meshes={};
 for(const m of meta){
  const q=new Uint16Array(bin,m.offV,m.nv*3),p=new Float32Array(q.length);
  for(let i=0;i<q.length;i++)p[i]=m.min[i%3]+q[i]*m.size[i%3]/65535;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(p,3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin,m.offI,m.ni),1));
  g.translate(0,-3.3,4.5);g.computeVertexNormals();
  const bone=m.name==='cranium'||m.name==='jaw';
  const mat=new THREE.MeshStandardMaterial({color:bone?0x9fd8ed:m.name==='cerebrum'?0xf180a8:0xa783df,
   transparent:bone,opacity:bone?.27:1,depthWrite:!bone,side:bone?THREE.DoubleSide:THREE.FrontSide,roughness:.72});
  const obj=new THREE.Mesh(g,mat); obj.renderOrder=bone?2:0;meshes[m.name]=obj;root.add(obj);
 }
 const resize=()=>{const {clientWidth:w,clientHeight:h}=frame;if(!w||!h)return;camera.aspect=w/h;camera.position.z=Math.max(58,53/camera.aspect);camera.updateProjectionMatrix();renderer.setSize(w,h,false);};
 new ResizeObserver(resize).observe(frame);resize();
 let progress=0,prev=0;const point=new THREE.Vector3();
 renderer.setAnimationLoop(t=>{
  const blend=motion.matches?1:1-Math.exp(-Math.min(t-prev,70)/105);prev=t;
  progress+=(Number(open)-progress)*blend;
  root.rotation.y+=(yaw+headPose.yaw-root.rotation.y)*blend;
  root.rotation.x+=(pitch+headPose.pitch-root.rotation.x)*blend;
  root.rotation.z+=(headPose.roll-root.rotation.z)*blend;
  const e=camera.projectionMatrix.elements,span=2*camera.position.z;
  root.position.x+=(headPose.x*span/Math.abs(e[0])-root.position.x)*blend;
  root.position.y+=(-headPose.y*span/Math.abs(e[5])-root.position.y)*blend;
  root.scale.setScalar(1-.23*progress);
  for(const [k,mesh] of Object.entries(meshes)){
   const [x,y,z,r]=mriPartPose(k,progress);
   mesh.position.set(x,y,z);mesh.rotation.z=r;
  }
  meshes.cranium.material.opacity=.24+progress*.46;meshes.jaw.material.opacity=.67+progress*.22;
  renderer.render(scene,camera);
  if(progress>.08){
   const w=frame.clientWidth,h=frame.clientHeight;
   labels(Object.entries(meshes).map(([key,m])=>{
    if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();
    point.copy(m.geometry.boundingSphere.center).applyMatrix4(m.matrixWorld).project(camera);
    return {key,x:(1+point.x)*w*.5,y:(1-point.y)*h*.5};
   }));
  }else labels([]);
 });
 sceneReady=true;skull.disabled=false;$('loading').hidden=true;
}
model().catch(async error=>{
 console.warn('Using compatibility renderer:',error.message);
 try{
  frame.replaceChildren();
  const {canvasModel}=await import('./fallback.mjs');
  await canvasModel(frame,()=>({open,camera:Boolean(stream),yaw:yaw+headPose.yaw,pitch:pitch+headPose.pitch,roll:headPose.roll,offsetX:headPose.x,offsetY:headPose.y,reduce:motion.matches}),labels);
  sceneReady=true;skull.disabled=false;$('loading').hidden=true;
 }catch(error){
  console.error(error);$('loading').textContent='3D view unavailable in this browser. MRI still works.';
 }
});
const spread=mriSpread();
let handSetup,stream=null,epoch=0,raf,blinkModel,cpuFace,faceT=-Infinity,faceSetup;
const preview=document.createElement('canvas'),ctx=preview.getContext('2d');
preview.id='pose-preview';preview.hidden=true;stage.append(preview);
function renderHands(hands){
 const W=video.videoWidth||640,H=video.videoHeight||480;
 const width=Math.round(150*W/H);
 if(preview.width!==width||preview.height!==150){preview.style.aspectRatio=W+'/'+H;preview.width=width;preview.height=150;}
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,preview.width,preview.height);
 ctx.setTransform(-1,0,0,1,preview.width,0);
 for(const h of hands)paintHandBones(ctx,h.points,preview.width,preview.height);
 if(preview.hidden===Boolean(hands.length))preview.hidden=!hands.length;
}
function localHands(){
 if(!handSetup)handSetup=import('./hand-cpu.mjs').then(m=>m.prepareHandCPU()).catch(e=>{handSetup=null;throw e;});
 return handSetup;
}
async function setupFace(forceCpu=false){
 if(forceCpu&&cpuFace)return;
 if(faceSetup)return faceSetup;
 faceSetup=(async()=>{
  if(!forceCpu&&supportsFace&&!blinkModel)try{
   const MP=new URL('./assets/vision/',location.href).href;
   const {FilesetResolver,FaceLandmarker}=await import(MP+'vision_bundle.mjs');
   const files=await FilesetResolver.forVisionTasks(MP+'wasm');
   blinkModel=await FaceLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:MP+'models/face_landmarker.task',delegate:'GPU'},
    outputFaceBlendshapes:true,runningMode:'VIDEO',numFaces:1
   });return;
  }catch(e){console.info('Using compatibility head tracking:',e.message);}
  if(!blinkModel&&!cpuFace){const {prepareCpuFace}=await import('./face-cpu.mjs');cpuFace=await prepareCpuFace();}
 })().catch(err=>{console.warn('Head tracker unavailable:',err);if(stream)setHeadStatus('Head tracking unavailable. Hand controls still work.');})
 .finally(()=>{faceSetup=null;});
 return faceSetup;
}
function stop(message='Camera off. Buttons work in Demo.'){
 epoch++;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop());stream=null;
 video.pause();video.srcObject=null;video.hidden=true;preview.hidden=true;
 spread.reset();faceT=-Infinity;clearHead();setHeadStatus('Head tracking off.');
 $('camera').textContent='Start camera';$('mode').textContent='DEMO';$('hint').textContent='Drag to rotate';status.textContent=message;
}
$('camera').onclick=async()=>{
 if($('camera').textContent!=='Start camera'){stop();return;}
 const id=++epoch;
 $('camera').textContent='Cancel camera';status.textContent='Requesting camera permission…';
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera access is unavailable here.');
  const candidate=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480}}});
  if(id!==epoch){candidate.getTracks().forEach(t=>t.stop());return;}
  stream=candidate;video.srcObject=stream;video.hidden=false;await video.play();
  if(id!==epoch)return;
  status.textContent='Loading local hand tracking…';setHeadStatus('Loading head tracking…');void setupFace();
  const hands=await localHands();if(id!==epoch)return;
  hands.reset();spread.reset();
  $('camera').textContent='Stop camera';$('mode').textContent='CAMERA';$('hint').textContent='Show both open palms';
  status.textContent='Hand tracking ready. Show both open palms.';
  const blink=blinkPair();let previousFrame=-1,pending=false,lastFrame=-Infinity,latestCount=0,misses=0,faceBusy=false,faceErrors=0,interacting=false,lastHeadPaint=-Infinity;
  const showHint=(label,message)=>{
   if($('hint').textContent!==label)$('hint').textContent=label;
   if(status.textContent!==message)status.textContent=message;
  };
  function tick(t){
   if(id!==epoch)return;
   if(t-lastHeadPaint>=28){updateHeadView(t);lastHeadPaint=t;}
   if(!pending&&video.readyState>=2&&video.currentTime!==previousFrame&&t-lastFrame>=(interacting?58:78)){
    lastFrame=t;previousFrame=video.currentTime;pending=true;
    hands.detect(video).then(found=>{
     if(id!==epoch)return;
     misses=0;latestCount=found.length;renderHands(found);
     const aspect=video.videoWidth/(video.videoHeight||1), state=found.map(h=>handState(h.points,aspect)).filter(Boolean),now=performance.now();
     const move=spread.sample(state,open,now);
     if(move){interacting=true;setSkull(move.value);showHint('Spreading anatomy · '+Math.round(open*100)+'%','2 hands tracked · Spread apart to separate, closer to reassemble.');}
     else{
      interacting=false;
      showHint('Show both open palms',latestCount?latestCount+' hand'+(latestCount===1?'':'s')+' tracked · Open both palms to spread.':'Hand tracking ready. Show both open palms.');
     }
    }).catch(e=>{
     if(id!==epoch)return;
     if(++misses>=3){handSetup=null;hands.close();stop('Hand tracking stopped. Try Start camera again.');}
    }).finally(()=>{pending=false;});
   }
   if(!faceBusy&&(blinkModel||cpuFace)&&video.readyState>=2&&t-faceT>(cpuFace?(interacting?230:150):(interacting?132:82))){
    faceT=t;
    if(blinkModel)try{
     const f=blinkModel.detectForVideo(video,t),scores=f.faceBlendshapes?.[0]?.categories??[];
     applyHead(f.faceLandmarks?.[0]);
     const find=n=>scores.find(x=>x.categoryName===n)?.score;
     if(!latestCount&&blink(find('eyeBlinkLeft'),find('eyeBlinkRight'),t))setMri(!show);
    }catch{blinkModel.close();blinkModel=null;void setupFace(true);}
    else if(cpuFace){
     faceBusy=true;
     cpuFace(video).then(f=>{
      if(id!==epoch)return;
      faceErrors=0;applyHead(f?.landmarks);
     }).catch(()=>{
      if(id===epoch&&++faceErrors>=3){cpuFace=null;setHeadStatus('Head tracking stopped. Restart the camera to retry.');}
     }).finally(()=>{faceBusy=false;});
    }
   }
   if((blinkModel||cpuFace)&&!headStable&&!Number.isFinite(poseSeen))setHeadStatus('Face the camera to move the 3D model.');
   raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
 }catch(err){
  if(id!==epoch)return;
  console.error(err);
  stop(err.name==='NotAllowedError'?'Camera permission was not granted. You can still use Demo.':'Camera or tracking could not start. You can still use Demo.');
 }
};
$('camera').disabled=false;
window.addEventListener('pagehide',()=>{stop();handSetup?.then(h=>h.close()).catch(()=>{});handSetup=null;});
