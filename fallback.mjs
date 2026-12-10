import {mriPartPose} from "./spatial-gestures.mjs";
import {frameBlend} from "./drag-stabilizer.mjs";
// Canvas renderer using a simplified version of the same 3D meshes.
export async function canvasModel(frame,get,setLabels){
 const items=await fetch('./assets/anatomy-lite.json').then(r=>{if(!r.ok)throw Error('Fallback models unavailable');return r.json();});
 // Lower triangle count makes simultaneous camera inference and drawing practical on Canvas.
 let cameraItems;
 fetch('./assets/face-lite-mesh.json').then(r=>r.ok?r.json():null)
  .then(a=>{if(a)cameraItems=a.filter(m=>Object.hasOwn(centers,m.name));}).catch(()=>{});
 const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)throw Error('Canvas unavailable');
 frame.append(canvas);
 let dirty=true,last='',amt=0,previous=0,yaw=.5,pitch=.05,roll=0,offsetX=0,offsetY=0,lastDraw=-Infinity;
 const centers=Object.fromEntries(items.map(m=>[m.name,m.p.reduce((a,v)=>a.map((n,i)=>n+v[i]/m.p.length),[0,0,0])]));
 new ResizeObserver(()=>{const ratio=Math.min(1.4,devicePixelRatio||1);const w=frame.clientWidth,h=frame.clientHeight;if(w&&h){canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);dirty=true;}}).observe(frame);
 function draw(t){
  requestAnimationFrame(draw);
  const s=get();if(s.camera&&t-lastDraw<30)return;lastDraw=t;
  const target=s.open, a=s.reduce?1:frameBlend(t-previous,85);previous=t;
  const toward=(p,n)=>Math.abs(p-n)<.001?n:p+(n-p)*a;
  amt=toward(amt,target);yaw=toward(yaw,s.yaw);pitch=toward(pitch,s.pitch);
  roll=toward(roll,s.roll);offsetX=toward(offsetX,s.offsetX);offsetY=toward(offsetY,s.offsetY);
  const y=yaw,x=pitch,r=roll;
  const meshes=s.camera&&cameraItems?.length===4?cameraItems:items;
  const key=[y,x,r,amt,offsetX,offsetY,Number(meshes===cameraItems)].map(n=>n.toFixed(3)).join();
  if(!dirty&&key===last)return;
  dirty=false;last=key;
  const w=canvas.width,h=canvas.height,scale=Math.min(w/52,h/41)*(1-.23*amt);
  const sy=Math.sin(y),cy=Math.cos(y),sx=Math.sin(x),cx=Math.cos(x),sr=Math.sin(r),cr=Math.cos(r);
  const polys=[],marks=[];
  for(const m of meshes){
   const skull=m.name==='cranium',jaw=m.name==='jaw',bone=skull||jaw;
   const [dx,dy,dz,spin]=mriPartPose(m.name,amt),co=Math.cos(spin),si=Math.sin(spin);
   const transform=([a,b,c])=>{
    const q=co*a-si*b+dx,u=si*a+co*b+dy,v=c+dz;
    const xx=cy*q+sy*v,zz=cy*v-sy*q,yy=cx*u-sx*zz,z=cx*zz+sx*u;
    return [cr*xx-sr*yy,sr*xx+cr*yy,z];
   };
   const vs=m.p.map(transform);
   if(amt>.08){
    const [x,y,z]=transform(centers[m.name]),f=scale*60/(60-z);
    marks.push({key:m.name,x:(w*(.54+offsetX)+x*f)*frame.clientWidth/w,y:(h*(.53+offsetY)-y*f)*frame.clientHeight/h});
   }
   const base=bone?[155,207,226]:m.name==='cerebrum'?[231,110,155]:[168,118,211];
   for(const [i,j,k] of m.f){
    const a=vs[i],b=vs[j],c=vs[k],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
    if(nz<=0)continue;
    const shade=.53+.47*Math.max(0,(.32*nx+.49*ny+.8*nz)/(Math.hypot(nx,ny,nz)||1));
    polys.push({a,b,c,z:a[2]+b[2]+c[2],color:base.map(v=>Math.round(v*shade)),alpha:skull?.21+.65*amt:jaw?.72:1});
   }
  }
  polys.sort((a,b)=>a.z-b.z);ctx.clearRect(0,0,w,h);
  for(const p of polys){
   ctx.globalAlpha=p.alpha;ctx.fillStyle=ctx.strokeStyle='rgb('+p.color.join(',')+')';ctx.lineWidth=s.camera?.42:.58;
   ctx.beginPath();p0(p.a);p0(p.b);p0(p.c);ctx.closePath();ctx.fill();if(!s.camera||p.alpha>=.70)ctx.stroke();
  }
  ctx.globalAlpha=1;setLabels(marks);
  function p0([x,y,z]){const f=scale*60/(60-z);ctx.lineTo(w*(.54+offsetX)+x*f,h*(.53+offsetY)-y*f);}
 }
 requestAnimationFrame(draw);
}
