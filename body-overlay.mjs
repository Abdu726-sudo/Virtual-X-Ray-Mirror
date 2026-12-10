import {BODY_BONES} from './tracking-continuity.mjs';
// Compatibility renderer for the existing procedural body rig.
export function paintBody(ctx,pose,w,h,mode,view){
 if(mode==='off')return;
 const anatomy=view==='anatomy', color=anatomy?'#f1e0c6':'#c6edff';
 ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineCap='round';
 for(const [i,j,upper,r,offset] of BODY_BONES){
  if(!upper&&mode!=='full')continue;
  const a=pose[i],b=pose[j];if(!a||!b)continue;
  const x=a.x*w,y=a.y*h,dx=b.x*w-x,dy=b.y*h-y,len=Math.hypot(dx,dy);
  if(len<3)continue;
  ctx.save();ctx.translate(x-offset*dy*.044,y+offset*dx*.044);ctx.rotate(Math.atan2(dy,dx));
  const R=Math.max(1.5,len*r),t=anatomy?'242,224,197':'151,218,255';
  const fill=ctx.createLinearGradient(0,-R,0,R);
  fill.addColorStop(0,color);fill.addColorStop(.49,'rgba('+t+(anatomy?',.65)':',.18)'));fill.addColorStop(1,color);
  ctx.fillStyle=fill;ctx.lineWidth=.7;ctx.globalAlpha=.75;
  ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(0,-R,len*.1,-R,len*.22,-R*.46);
  ctx.bezierCurveTo(len*.6,-R*.32,len,-R,len,0);
  ctx.bezierCurveTo(len,R,len*.6,R*.32,len*.22,R*.46);
  ctx.bezierCurveTo(len*.1,R,0,R,0,0);ctx.fill();ctx.stroke();ctx.restore();
 }
 const [l,r,lh,rh]=[11,12,23,24].map(i=>pose[i]);
 if(l&&r&&lh&&rh){
  const cx=(l.x+r.x)*w*.5,cy=(l.y+r.y)*h*.5,ex=(lh.x+rh.x)*w*.5,ey=(lh.y+rh.y)*h*.5;
  const L=Math.hypot(ex-cx,ey-cy),R=Math.hypot((l.x-r.x)*w,(l.y-r.y)*h);
  if(L>10&&R>10){
   ctx.translate(cx,cy);ctx.rotate(Math.atan2(ey-cy,ex-cx)-Math.PI/2);
   ctx.globalAlpha=.65;ctx.lineWidth=Math.max(1,R*.017);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,L*.9);ctx.stroke();
   for(let i=0;i<9;i++)for(const sign of [-1,1]){
    const y=L*(.08+i*.072),span=R*(.31+Math.sin(i*Math.PI/9)*.13);
    ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(sign*span,y-.08*L,sign*span,y+.12*L,0,y+.12*L);ctx.stroke();
   }
  }
 }
 ctx.restore();
}
