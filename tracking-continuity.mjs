// Keep detector samples separate from the pose drawn on every animation frame.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:(a.z||0)+((b.z||0)-(a.z||0))*t});
export function poseBuffer(){
 let joints=[],last=null;
 return {
  reset(){joints=[];last=null;},
  accept(raw,now){
   if(!raw)return;
   raw.forEach((p,i)=>{
    const j=joints[i], good=(p?.visibility??1)>=(j&&now-j.seen<480?.40:.56);
    if(!valid(p)||!good||p.x<-.06||p.x>1.06||p.y<-.06||p.y>1.06)return;
    const point={x:p.x,y:p.y,z:Number.isFinite(p.z)?p.z:0};
    if(!j||now-j.seen>550){joints[i]={target:point,shown:point,seen:now};return;}
    // Do not snap on a single implausible low-confidence sample.
    if(distance(j.target,point)>.24&&(p.visibility??1)<.80&&(!j.outlier||distance(j.outlier,point)>.065)){j.outlier=point;return;}
    j.target=point;j.seen=now;j.outlier=null;
   });
  },
  frame(now){
   const dt=last===null?16:clamp(now-last,0,65);last=now;
   return joints.map(j=>{
    if(now-j.seen>530)return null;
    const d=distance(j.shown,j.target), t=1-Math.exp(-dt/(d>.065?40:83));
    j.shown=mix(j.shown,j.target,t);return j.shown;
   });
  }
 };
}
const arms=[[13,15],[14,16]];
// Two hands can cross; minimize total assignment cost rather than letting both take one wrist.
export function matchWrists(hands,pose){
 const result=[null,null], slots=[0,1].filter(i=>valid(hands[i]?.[0]));
 const live=arms.filter(([e,w])=>valid(pose[e])&&valid(pose[w]));
 let best=Infinity;
 for(const a of [null,...live])for(const b of [null,...live]){
  if(a&&a===b)continue;
  const pairs=[a,b];
  if(pairs.some((pair,i)=>pair&&!slots.includes(i)))continue;
  let score=0,ok=true;
  for(const i of slots){
   const pair=pairs[i];
   if(!pair){score+=1;continue;}
   const [e,w]=pair, radius=clamp(distance(pose[e],pose[w])*.66,.055,.16);
   const d=distance(hands[i][0],pose[w])/radius;
   if(d>1){ok=false;break;}
   score+=d;
  }
  if(ok&&score<best){best=score;result[0]=a?.[1]??null;result[1]=b?.[1]??null;}
 }
 return result;
}
export function attachForearms(pose,hands){
 const result=pose.slice();
 matchWrists(hands,pose).forEach((w,i)=>{
  if(w===null)return;
  // Pose depth is body-relative; hand depth is wrist-relative.
  result[w]={...pose[w],x:hands[i][0].x,y:hands[i][0].y};
 });
 return result;
}
export function retainedHand(sample,now,pose){
 if(!sample)return null;
 const age=now-sample.at,p=sample.points,w=sample.wrist;
 if(age<=210)return {points:p,opacity:1};
 const current=w==null?null:pose[w];
 const fist=approximateFist(p,pose,w);
 if(age>260&&fist&&valid(sample.anchor)&&distance(current,sample.anchor)<.29)return {points:fist,opacity:.87};
 if(!valid(current)||!valid(sample.anchor)||distance(current,sample.anchor)>.26)
  return age<510?{points:p,opacity:clamp((510-age)/180,0,1)}:null;
 // With a current compact hand signal from the pose model, keep a curled
 // approximation until detailed landmarks return. It is never used for gestures.
 if(age>=920)return null;
 const dx=current.x-sample.anchor.x,dy=current.y-sample.anchor.y;
 return {points:p.map(q=>({...q,x:q.x+dx,y:q.y+dy})),opacity:clamp((920-age)/240,0,1)};
}
export function approximateFist(points,pose,wrist){
 if(wrist!==15&&wrist!==16)return null;
 const base=pose[wrist], side=wrist-15;
 const knuckles=[pose[17+side],pose[19+side]], thumb=pose[21+side];
 if(!valid(base)||!knuckles.every(valid)||!valid(thumb))return null;
 const reference=distance(points[0],points[9]), span=distance(knuckles[0],knuckles[1]);
 const end={x:(knuckles[0].x+knuckles[1].x)*.5,y:(knuckles[0].y+knuckles[1].y)*.5};
 const reach=distance(base,end);
 if(reference<.018||span>reference*.98||reach<reference*.25||reach>reference*1.22||distance(base,thumb)>reference*1.3)return null;
 const a=points[0], v=points[9], t=Math.atan2(end.y-base.y,end.x-base.x)-Math.atan2(v.y-a.y,v.x-a.x);
 const c=Math.cos(t),s=Math.sin(t),scale=clamp(reach/reference,.67,1.2);
 const q=points.map(p=>({...p,x:base.x+((p.x-a.x)*c-(p.y-a.y)*s)*scale,y:base.y+((p.x-a.x)*s+(p.y-a.y)*c)*scale}));
 for(const k of [5,9,13,17]){
  const u=q[k], dx=end.x-base.x, dy=end.y-base.y;
  for(const [j,forward,side,z] of [[1,.40,.12,.11],[2,.16,.19,.23],[3,-.14,.14,.28]]){
   q[k+j]={...q[k+j],x:u.x+dx*forward-dy*side,y:u.y+dy*forward+dx*side,z:(u.z||0)-reach*z};
  }
 }
 // Retain the thumb's base and bring the tip in with the current pose proxy.
 q[4]={...q[4],x:thumb.x,y:thumb.y};q[3]=mix(q[2],q[4],.48);
 return q;
}
export function handRegion(sample,pose,w,h){
 if(!sample?.points?.[0]||!w||!h)return null;
 const p=sample.points, a=p[0], wrist=sample.wrist==null?null:pose[sample.wrist];
 const follow=valid(wrist)&&valid(sample.anchor)&&distance(wrist,sample.anchor)<.25;
 const x=(a.x+p[9].x)*.5+(follow?wrist.x-sample.anchor.x:0);
 const y=(a.y+p[9].y)*.5+(follow?wrist.y-sample.anchor.y:0);
 const palm=Math.hypot((a.x-p[9].x)*w,(a.y-p[9].y)*h);
 const size=Math.min(w,h,Math.max(Math.min(w,h)*.28,palm*4.3));
 return {x:clamp(x*w-size/2,0,w-size),y:clamp(y*h-size/2,0,h-size),size};
}

export const BODY_BONES=[[11,13,1,.065,0],[12,14,1,.065,0],[13,15,1,.038,-1],[13,15,1,.033,1],[14,16,1,.038,-1],[14,16,1,.033,1],[23,25,0,.075,0],[24,26,0,.075,0],[25,27,0,.045,-1],[25,27,0,.035,1],[26,28,0,.045,-1],[26,28,0,.035,1],[27,31,0,.045,0],[28,32,0,.045,0],[11,12,1,.025,0],[23,24,0,.055,0]];

export function coverPoint(p,w,h,vw,vh){
 if(!p||!vw||!vh)return p;
 const s=Math.max(w/vw,h/vh);
 return {...p,x:.5+(p.x-.5)*vw*s/w,y:.5+(p.y-.5)*vh*s/h,z:(p.z||0)*vw*s/w};
}
