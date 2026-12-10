// Layout takes the model's true projected anchor (not the adjusted grab dot).
export function partDetached(offset, amount=0){
 return amount>.04 || Math.hypot(offset.x,offset.y)>.012 ||
  Math.hypot(offset.pitch,offset.yaw,offset.roll)>.10;
}
export function labelForAnatomy(item){
 if(item.jaw)return "jaw";
 if(item.layer==="skull")return "cranium";
 if(item.layer==="brain")return /^(Cerebellum|Pons|Medulla)/.test(item.t)?"hindbrain":"cerebrum";
 return item.layer;
}
export function placePartLabels(anchors,w,h){
 const keep=(n,lo,hi)=>Math.max(lo,Math.min(hi,n)),out=[];
 for(const a of anchors){
  if(!Number.isFinite(a.x+a.y)||a.x<0||a.y<0||a.x>w||a.y>h)continue;
  const width=Math.min(a.width,w-12),half=width/2,ax=a.x,ay=a.y;
  const candidates=[[0,-27],[0,28],[half+18,0],[-half-18,0],[20,-47],[-20,48]];
  let best;
  for(const [dx,dy] of candidates){
   const x=keep(ax+dx,half+6,w-half-6),y=keep(ay+dy,15,h-15);
   const overlaps=out.reduce((s,b)=>s+Math.max(0,(width+b.width)/2+5-Math.abs(b.x-x))*Math.max(0,26-Math.abs(b.y-y)),0);
   const coversAnchor=Math.abs(x-ax)<=half+8&&Math.abs(y-ay)<=16;
   const score=overlaps*8+Math.hypot(x-ax,y-ay)+(coversAnchor?140:0);
   if(!best||score<best.score)best={x,y,width,ax,ay,key:a.key,score};
  }
  out.push(best);
 }
 return out;
}
