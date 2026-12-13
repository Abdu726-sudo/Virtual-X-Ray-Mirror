export const PARTS=Object.freeze({
 cranium:{label:'Skull',x:-15,y:7,z:-4,rz:.32},
 jaw:{label:'Jaw',x:0,y:-7,z:2,rz:-.2},
 cerebrum:{label:'Cerebrum',x:17,y:8,z:-2,rz:-.19},
 hindbrain:{label:'Cerebellum & brainstem',x:20,y:-2,z:-5,rz:.25},
 eyes:{label:'Eyes',x:-16,y:-5,z:7,rz:0},
 muscles:{label:'Face muscles',x:13,y:-9,z:4,rz:-.25},
});
export const clamp = n => Math.max(0,Math.min(1,n));
export function partPose(key,p){
 const s=PARTS[key];return {x:s.x*p,y:s.y*p,z:s.z*p,rz:s.rz*p};
}
export function handState(h, aspect=1){
 if(!h?.[17])return null;
 const dist=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
 const scale=(dist(h[0],h[9])+dist(h[5],h[17]))/2;
 if(scale<.025) return null;
 const fingers=[[8,6],[12,10],[16,14],[20,18]];
 const ratio=dist(h[4],h[8])/scale;
 const wx=h[17].wx-h[5].wx,wz=h[17].wz-h[5].wz;
 const palmAngle=Number.isFinite(wx+wz)&&Math.hypot(wx,wz)>.016?Math.atan2(wz,-wx):undefined;
 const extended=fingers.filter(([t,p])=>h[t]&&h[p]&&dist(h[t],h[0])>dist(h[p],h[0])*1.09).length;
 const open=ratio>.36&&extended>=3;
 return {ratio,x:1-(h[4].x+h[8].x)/2,y:(h[4].y+h[8].y)/2,
  angle:Math.atan2((h[9].x-h[0].x)*aspect,h[0].y-h[9].y),palmX:1-(h[5].x+h[9].x+h[17].x)/3,palmY:(h[5].y+h[9].y+h[17].y)/3,palmAngle,open,
  pointX:1-h[8].x,pointY:h[8].y,scale:scale/aspect};
}
// The active key is latched at pinch start. Horizontal motion is relative to
// that pinch, so bringing your hand back into view can't jump a different part.
export function makePinchController(){
 let active=null, armed=false, tight=0, released=0, pending=null;
 return {
  reset(){active=null;armed=false;tight=0;released=0;pending=null;},
  sample(hand,key){
   if(!hand)return {key:active,state:active?'paused':'missing'};
   const ratio=hand.ratio;
   if(active){
    if(ratio>.51){
     if(++released>=2){active=null;armed=true;tight=0;pending=null;return {state:'ready'};}
     return {key:active,state:'paused'};
    }
    released=0;
    return {key:active,state:'drag'};
   }
   if(ratio>.38){armed=true;tight=0;pending=null;return {state:'ready'};}
   if(armed&&ratio<.32&&(key||pending)){
    if(!tight)pending=key;
    if(++tight>=2){active=pending;armed=false;pending=null;return {key:active,state:'drag'};}
   }else{tight=0;pending=null;}
   return {state:'hold'};
  }
 };
}

// Landmarks on the source model, plus markers for transparent or internal parts.
export const GRAB=Object.freeze({
 cranium:{point:[0,10.0,1.8],caption:'Skull',color:'#b0ebff'},
 jaw:{point:[0,-6.5,3.9],caption:'Jaw',color:'#a5cfff'},
 cerebrum:{point:[-4,9.0,-5.9],caption:'Brain',color:'#ff9fc0'},
 hindbrain:{point:[4,2.5,-10],caption:'Hindbrain',color:'#d9b0ff'},
 eyes:{point:[3,2.8,3.7],caption:'Eyes',color:'#fff39d'},
 muscles:{point:[-6.2,-.8,.9],caption:'Muscles',color:'#ffab9c'},
});
export function arrangeTargets(points,w,h){
 const out=[];const gap=w<400?32:39,edge=19;
 const offsets=[[0,0],[0,-1],[1,0],[-1,0],[0,1],[1,-1],[-1,-1],[1,1],[-1,1],[0,-2],[2,0],[-2,0],[0,2]];
 for(const pt of points){
  if(!Number.isFinite(pt.x)||!Number.isFinite(pt.y)||pt.x<3||pt.y<3||pt.x>w-3||pt.y>h-3)continue;
  const opts=offsets.map(([x,y])=>({x:Math.max(edge,Math.min(w-edge,pt.x+gap*x)),y:Math.max(edge,Math.min(h-edge,pt.y+gap*y))}));
  const pos=opts.find(p=>out.every(t=>Math.hypot(t.x-p.x,t.y-p.y)>=gap-1))||opts[0];
  out.push({...pos,key:pt.key,anchorX:pt.x,anchorY:pt.y});
 }
 return out;
}
export function targetNear(targets,x,y,radius){
 let best=null,d=radius;
 for(const t of targets){const a=Math.hypot(t.x-x,t.y-y);if(a<d){d=a;best=t.key;}}
 return best;
}
export function pointInTri(x,y,a,b,c){
 const sign=(p,q)=>(x-q[0])*(p[1]-q[1])-(p[0]-q[0])*(y-q[1]);
 const d1=sign(a,b),d2=sign(b,c),d3=sign(c,a);
 return Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>0.001 &&
   !((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0));
}

export const zeroMotion=()=>({x:0,y:0,roll:0,yaw:0,pitch:0});
const range=(v,l,h)=>Math.max(l,Math.min(h,v));
const angleBetween=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function moveFrom(start,current,original){
 return {...original,x:range(original.x+current.x-start.x,-.40,.40),y:range(original.y+current.y-start.y,-.37,.37),
  roll:original.roll+angleBetween(current.angle??0,start.angle??0)};
}
// A camera pinch moves the latched part without changing its orientation.
export function dragHeld(motion,previous,current){
 if(!previous)return {...motion};
 return {...motion,x:range(motion.x+current.x-previous.x,-.86,.86),
  y:range(motion.y+current.y-previous.y,-.86,.86)};
}
// Intrinsic XYZ rotation shared by the hand-controlled Canvas rig.
export function rotatePart([x,y,z],pitch,yaw,roll){
 let c=Math.cos(roll),s=Math.sin(roll);[x,y]=[c*x-s*y,s*x+c*y];
 c=Math.cos(yaw);s=Math.sin(yaw);[x,z]=[c*x+s*z,-s*x+c*z];
 c=Math.cos(pitch);s=Math.sin(pitch);return [x,c*y-s*z,s*y+c*z];
}
export function twoHandSpread(){
 let armed=0, base=null, initial=0, absent=0;
 return {
  reset(){armed=0;base=null;absent=0;},
  sample(hands,amount){
   const [a,b]=hands.filter(h=>h?.open);
   const gap=a&&b?Math.abs(a.palmX-b.palmX):0;
   if(!a||!b||gap<.055){
    if(++absent>=2)this.reset();
    return null;
   }
   absent=0;
   if(base===null){
    if(++armed<3)return null;
    base=gap;initial=amount;return {value:initial};
   }
   const difference=gap-base;
   return {value:clamp(initial+(Math.abs(difference)<.014?0:difference)/.235)};
  }
 };
}
// Visual shell subdivisions, not anatomical suture boundaries.
export function shellSector(x,y,z){return (x>=0?1:0)+(y>=4?2:0)+(z>=-5?4:0);}
export function shellOffset(k,amount){
 const directionX=k&1?1:-1, directionY=k&2?1:-1, directionZ=k&4?1:-1;
 return [directionX*(6.3+(k&4?1:0))*amount,directionY*(k&2?7:3.4)*amount,directionZ*5.4*amount];
}

// Continuous, critically damped skull separation. Keep controls responding even
// if the desired position changes mid-animation (slider or live hand gesture).
export function makeSkullMotion(){
 let value=0,velocity=0;
 return (target,elapsed,reduce=false)=>{
  target=clamp(target);
  if(reduce){velocity=0;return value=target;}
  const dt=Math.max(0,Math.min(elapsed,100))/1000,k=17;
  const gap=value-target,c=velocity+k*gap,decay=Math.exp(-k*dt);
  const next=(gap+c*dt)*decay;
  velocity=(velocity-k*c*dt)*decay;
  if((gap===0||Math.sign(gap)!==Math.sign(next))||
     (Math.abs(next)<.0005&&Math.abs(velocity)<.015)){
   velocity=0;return value=target;
  }
  return value=clamp(target+next);
 };
}
