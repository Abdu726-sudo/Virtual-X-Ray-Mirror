// Fit the visual skeleton only. Gesture hit tests and body wrists keep raw tracking.
export function fitRadiographHand(points,w,h){
 if(points?.length!==21||!(w>0&&h>0))return points;
 const wrist=points[0], palm=points[9];
 const dx=(palm.x-wrist.x)*w,dy=(palm.y-wrist.y)*h,palmLength=Math.hypot(dx,dy);
 if(!(palmLength>=8))return points;
 const ux=dx/palmLength,uy=dy/palmLength;
 // Keep small/compact poses unscaled. On a spread hand compensate slightly
 // for pixel landmarks lying inside the visible palm and fingertip silhouette.
 const openness=[8,12,16,20].reduce((n,i)=>n+((points[i].x-palm.x)*w*ux+(points[i].y-palm.y)*h*uy),0)/(4*palmLength);
 const spread=Math.max(0,Math.min(1,(openness-.20)/.46));
 if(!spread)return points;
 return points.map((p,i)=>{
  if(i===0)return p;
  const x=(p.x-wrist.x)*w,y=(p.y-wrist.y)*h;
  const along=(x*ux+y*uy)*.043*spread,across=(-x*uy+y*ux)*.042*spread;
  return {...p,x:p.x+(along*ux-across*uy)/w,y:p.y+(along*uy+across*ux)/h};
 });
}
export function handBoneScale(length,end,fullFit){
 const distal=end===4||end===8||end===12||end===16||end===20;
 return [distal&&!fullFit?length*.8:length,length*(distal?.94:1)];
}
