// Camera detections are irregular. Keep the same hand across label flips,
// reject discontinuities and smooth the pinch before moving a part.
export const GRAB_GRACE_MS=580;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const matchDistance=(a,b)=>(distance(a[0],b[0])+distance(a[9],b[9]))*.5;
const turn=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function assignHands(found,labels,prior,now){
 const options=found.map((p,i)=>({p,label:labels[i],slot:labels[i]==="Left"?0:1}));
 let best=null,bestScore=Infinity;
 const active=prior.map(e=>e&&now-e.at<GRAB_GRACE_MS?e:null);
 for(const order of (options.length===2?[[0,1],[1,0]]:options.length===1?[[0],[1]]:[[]])){
  let score=0;
  for(let i=0;i<order.length;i++){
   const j=order[i],a=active[j],v=options[i];
   score+=a? Math.min(.45,matchDistance(a.points,v.p))+(v.slot===j?0:.018) : .17+(v.slot===j?0:.035);
  }
  if(score<bestScore){bestScore=score;best=order;}
 }
 const next=[];
 best?.forEach((j,i)=>{
  const {p,label}=options[i],a=active[j];
  const d=a?matchDistance(a.points,p):0;
  if(a?.locked&&d>.20)return;
  next[j]={points:p,right:a?.right??(label?label==="Left":j===0),at:now,locked:a?.locked||false};
 });
 return next;
}
export function smoothGrip(previous,raw,now,rebase=false){
 if(!previous||rebase||now-previous.at>265||now<previous.at)return {...raw,at:now,rebase:true};
 const dt=Math.max(12,now-previous.at);
 const d=distance(previous,raw);
 if(d>.23){
  if(previous.outlier&&distance(previous.outlier,raw)<.055)return {...raw,at:now,rebase:true};
  return {...previous,at:now,rebase:false,outlier:raw};
 }
 // Settle small shake without adding the same lag to deliberate movement.
 const a=1-Math.exp(-dt/(d>.035?28:115));
 const angle=turn(raw.angle,previous.angle);
 return {...raw, x:previous.x+(raw.x-previous.x)*a, y:previous.y+(raw.y-previous.y)*a,
  angle:previous.angle+(Math.abs(angle)<.035?0:angle*a), at:now,rebase:false};
}
export const frameBlend=(elapsed,ms)=>1-Math.exp(-Math.max(0,Math.min(elapsed,90))/ms);
