const bound=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
// Recover a usable pose from landmarks if the detector supplies no matrix.
export function landmarkPose(lm,px,py,aspect){
 const l=lm?.[33],r=lm?.[263],n=lm?.[1];
 if(!l||!r||!n)return null;
 const dx=r.x-l.x,dy=r.y-l.y,dist=Math.hypot(dx,dy/aspect);
 if(!(dist>.008))return null;
 const mx=(l.x+r.x)/2,my=(l.y+r.y)/2,depth=bound(8.892*px/(2*dist),16,290);
 return {yaw:bound((mx-n.x)/dist*2.5,-.72,.72),
  pitch:bound(((n.y-my)/aspect/dist-.35)*1.05,-.42,.42),
  roll:Math.atan2(-dy/aspect,dx),x:(mx*2-1)*depth/px,y:(1-my*2)*depth/py,z:-depth};
}
// p is the centered mesh used by the software renderer. Undo its asset centering
// before applying the same projection that pins the WebGL model to the face.
export function projectFacePoint(m,p,w,h){
 const [x,localY,localZ]=p,y=localY+3.3,z=localZ-4.5;
 const q=m[3]*x+m[7]*y+m[11]*z+m[15];
 if(!(q>1e-6))return [NaN,NaN];
 const a=(m[0]*x+m[4]*y+m[8]*z+m[12])/q;
 const b=(m[1]*x+m[5]*y+m[9]*z+m[13])/q;
 return [(1-a)*.5*w,(1-b)*.5*h];
}


// Larger means closer, in the same coordinate frame used to project the face.
export function facePaintDepth(m,p){
 return -(m[3]*p[0]+m[7]*(p[1]+3.3)+m[11]*(p[2]-4.5)+m[15]);
}
