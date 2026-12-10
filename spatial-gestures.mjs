const wrapAngle=value=>Math.atan2(Math.sin(value),Math.cos(value));
export const neutralHead=()=>({x:0,y:0,yaw:0,pitch:0,roll:0});
const cap=(v,max)=>Math.min(max,Math.max(-max,v));
export function referenceHeadTracker(){
 let neutral=null;
 return {
  reset(){neutral=null;},
  sample(points,aspect=1){
   const a=points?.[33],b=points?.[263],n=points?.[1],chin=points?.[152];
   if(!a||!b||!n||!chin||![a,b,n,chin].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;
   const dx=b.x-a.x,dy=(b.y-a.y)/aspect,span=Math.hypot(dx,dy);
   if(span<.032)return null;
   const midX=(a.x+b.x)/2,midY=(a.y+b.y)/2;
   const noseX=n.x-midX,noseY=(n.y-midY)/aspect;
   const chinX=chin.x-midX,chinY=(chin.y-midY)/aspect;
   const vertical=(x,y)=>(dx*y-dy*x)/span;
   const eyesToChin=vertical(chinX,chinY);
   const pose={x:1-midX,y:midY,yaw:-(dx*noseX+dy*noseY)/(span*span),pitch:vertical(noseX,noseY)/Math.max(.035,eyesToChin),roll:Math.atan2(dy,dx)};
   if(!neutral)neutral=pose;
   return {
    x:cap((pose.x-neutral.x)*1.12,.22),y:cap((pose.y-neutral.y)*1.12,.18),
    yaw:cap((pose.yaw-neutral.yaw)*3.8,.80),pitch:cap((pose.pitch-neutral.pitch)*2.8,.56),
    roll:cap(wrapAngle(pose.roll-neutral.roll),.62)
   };
  },
 };
}
// Open palms together (but both visible), then spread to pull the model apart.
// Retain the last openness when either palm temporarily goes out of view.
export function mriSpread(){
 let seed=null,near=0,seen=-Infinity,aligned=false,lastGap=null,smoothed=null;
 return {
  reset(){seed=null;near=0;seen=-Infinity;aligned=false;lastGap=null;smoothed=null;},
  sample(hands,value,now){
   const palms=hands.filter(h=>h?.open);
   if(palms.length!==2){
    if(now-seen>480)this.reset();
    return null;
   }
   const [a,b]=palms, gap=Math.abs(a.palmX-b.palmX);
   if(gap<.028||Math.abs(a.palmY-b.palmY)>.25){
    if(now-seen>480)this.reset();
    return null;
   }
   const dt=now-seen;seen=now;
   if(lastGap!=null&&Math.abs(gap-lastGap)>.24){lastGap=gap;return {value:smoothed??value,holding:true};}
   lastGap=gap;
   if(!seed){
    if(++near<2)return null;
    seed={gap,value};aligned=gap<=.34;smoothed=value;
    return {value,holding:true};
   }
   if(dt>380){seed={gap,value:smoothed??value};return {value:smoothed??value,holding:true};}
   const delta=gap-seed.gap;
   let goal=Math.min(1,Math.max(0,seed.value+(Math.abs(delta)<.018?0:delta)/(aligned?.22:.29)));
   if(goal<.025)goal=0;
   if(goal>.975)goal=1;
   const blend=1-Math.exp(-Math.max(12,Math.min(dt,180))/75);
   smoothed=Math.abs(goal-smoothed)<.025?goal:smoothed+(goal-smoothed)*blend;
   return {value:smoothed,holding:true};
  },
 };
}
export function mriPartPose(key, amount){
 const spread={
  cranium:[-15,4.6,-3.2,.28],jaw:[-5,-10,4.5,-.18],
  cerebrum:[10,6.2,.5,-.12],hindbrain:[10,-6.0,4.0,.18]
 }[key];
 return spread.map(v=>v*amount);
}
