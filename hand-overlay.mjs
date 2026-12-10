export const FINGERS=[[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]];
// A stylized radiographic hand: five metacarpals, carpal cluster and independently shaped phalanges.
export function paintHandBones(ctx, points, w, h, fullFit=false){
 if(points?.length!==21)return;
 const p=points.map(v=>[v.x*w,v.y*h]);
 const span=Math.hypot(p[5][0]-p[17][0],p[5][1]-p[17][1]);
 if(!Number.isFinite(span)||span<7)return;
 ctx.save();
 const wrist=p[0], palm=p[9];
 const base=u=>[wrist[0]+(palm[0]-wrist[0])*u,wrist[1]+(palm[1]-wrist[1])*u];
 const bone=(a,b,width,tip=false)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy);
  if(n<1)return;
  const r=Math.min(width,n*.36);
  ctx.save();ctx.translate(a[0],a[1]);ctx.rotate(Math.atan2(dy,dx));
  const glow=ctx.createLinearGradient(0,-r,0,r);
  glow.addColorStop(0,"rgba(107,189,242,.52)");glow.addColorStop(.5,"rgba(224,248,255,.96)");glow.addColorStop(1,"rgba(97,176,232,.48)");
  ctx.fillStyle=glow;ctx.strokeStyle="rgba(181,228,251,.62)";ctx.lineWidth=Math.max(.5,r*.14);
  const start=n*.09,end=n*(fullFit&&tip?.97:.91);
  ctx.beginPath();ctx.moveTo(start,-r*.55);
  ctx.bezierCurveTo(start,-r*1.15,n*.29,-r*.70,n*.48,-r*.43);
  ctx.bezierCurveTo(n*.73,-r*.38,end,-r,end,-r*.48);
  ctx.quadraticCurveTo(end+r*.5,0,end,r*.48);
  ctx.bezierCurveTo(end,r,n*.73,r*.38,n*.48,r*.43);
  ctx.bezierCurveTo(n*.29,r*.7,start,r*1.15,start,r*.55);
  ctx.quadraticCurveTo(start-r*.4,0,start,-r*.55);
  ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
 };
 for(let f=0;f<5;f++){
  const ids=FINGERS[f],root=f===0?p[1]:base(.13+f*.016);
  if(f===0)bone(wrist,root,span*.075);else bone(root,p[ids[0]],span*(.077-f*.004));
  for(let j=0;j<3;j++)bone(p[ids[j]],p[ids[j+1]],span*(.064-j*.011-(f===4?.011:0)),j===2);
 }
 const wristAngle=Math.atan2(palm[1]-wrist[1],palm[0]-wrist[0]);
 for(let row=0;row<2;row++)for(let col=-1;col<=1;col++){
  const o=base(.08+row*.12),n=span*.087*(col+(row?.25:0));
  ctx.fillStyle=row?"rgba(195,235,255,.88)":"rgba(153,214,247,.78)";
  ctx.beginPath();ctx.ellipse(o[0]-Math.sin(wristAngle)*n,o[1]+Math.cos(wristAngle)*n,span*.045,span*.034,wristAngle,.0,Math.PI*2);ctx.fill();
 }
 ctx.restore();
}
