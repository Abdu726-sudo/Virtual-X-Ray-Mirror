import {partIsVisible,viewSurface} from "./view-modes.mjs";
import {partDetached} from "./part-labels.mjs";
import {frameBlend} from "./drag-stabilizer.mjs";
import {projectFacePoint,facePaintDepth} from "./camera-fit.mjs";
import {PARTS,partPose,GRAB,pointInTri,shellSector,shellOffset,zeroMotion,rotatePart,makeSkullMotion} from "./part-control.mjs?v=20261213-2";
// Canvas renderer using a simplified version of the same 3D meshes.
export async function mirrorLite(frame,get,targets,live=false){
 const items=await fetch(live?'./assets/face-lite-mesh.json':'./assets/mirror-lite.json').then(r=>{if(!r.ok)throw Error('Fallback models unavailable');return r.json();});
 const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)throw Error('Canvas unavailable');
 frame.append(canvas);
 const centers=Object.fromEntries(items.map(m=>{
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const v of m.p)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}
  return [m.name,lo.map((v,k)=>(v+hi[k])/2)];
 }));
 let dirty=true,last='',lastPolys=[],burst=0,drawAt=-Infinity,paintAt=-Infinity,renderCost=0;
 const skullMotion=makeSkullMotion();
 const skull=items.find(m=>m.name==="cranium");
 const sectors=skull?.f.map(([i,j,k])=>{
  const a=skull.p[i],b=skull.p[j],c=skull.p[k];
  return shellSector((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3+3.3,(a[2]+b[2]+c[2])/3-4.5);
 })??[];
 const eased=Object.fromEntries(Object.keys(PARTS).map(k=>[k,0]));
 const shift=Object.fromEntries(Object.keys(PARTS).map(k=>[k,zeroMotion()]));
 new ResizeObserver(()=>{const ratio=Math.min(live?1:1.4,devicePixelRatio||1);const w=frame.clientWidth,h=frame.clientHeight;if(w&&h){canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);dirty=true;}}).observe(frame);
 function draw(now){
  requestAnimationFrame(draw);
  const s=get();
  if(s.live&&!s.active){
   if(last!=="inactive"){ctx.clearRect(0,0,canvas.width,canvas.height);last="inactive";lastPolys=[];targets([]);}
   return;
  }
  // Paint smoothly between detections, adapting only if this device is busy.
  const movingSkull=Math.abs(burst-s.burst)>.0001;
  const period=s.grabKey||movingSkull?(s.eco?34:16):s.live?40:16;
  if(s.live&&(!s.projection||now-drawAt<Math.max(period,Math.min(64,renderCost*1.65))))return;
  const dt=Number.isFinite(paintAt)?now-paintAt:34;
  drawAt=paintAt=now;
  const toward=(a,b,time=90)=>s.reduce||Math.abs(a-b)<.0004?b:a+(b-a)*frameBlend(dt,time);
  burst=skullMotion(s.burst,dt,s.reduce);
  for(const k of Object.keys(eased)){
   eased[k]=toward(eased[k],s.amounts[k]);
   for(const v of ["x","y","roll","yaw","pitch"])shift[k][v]=toward(shift[k][v],s.free[k][v],k===s.grabKey?42:80);
  }
  const y=s.live?0:.38,x=s.live?0:.035,r=0;
  const key=(s.live?s.revision+":":"")+s.selected+(s.aimedKey??"")+(s.grabKey??"")+s.view+":"+s.real+":"+s.bright+":"+Object.values(s.layers).join()+";"+[burst,...Object.values(eased),...Object.values(shift).flatMap(Object.values)].map(n=>n.toFixed(3)).join();
  if(!dirty&&key===last)return;
  dirty=false;last=key;const began=performance.now();
  const w=canvas.width,h=canvas.height,scale=Math.min(w/66,h/52);
  const sy=Math.sin(y),cy=Math.cos(y),sx=Math.sin(x),cx=Math.cos(x),sr=Math.sin(r),cr=Math.cos(r);
  const polys=[], pts=[];
  const anatomy=s.view==="anatomy";
  const depth=p=>anatomy&&s.live?facePaintDepth(s.projection,p):p[2];
  const screen=p=>{if(s.live)return projectFacePoint(s.projection,p,w,h);const [x,y,z]=p,f=scale*60/(60-z);return [w*.50+x*f,h*.49-y*f];};
  for(const m of items){
   const skull=m.name==='cranium',jaw=m.name==='jaw',bone=skull||jaw;
   const amt=Math.max(eased[m.name],skull?0:burst*.60),p=partPose(m.name,amt),free=shift[m.name];
   const detached=partDetached(free,amt);
   if(!partIsVisible(s.layers,m.name))continue;
   const spin=p.rz-free.roll,center=centers[m.name],pivot=Math.abs(free.roll)+Math.abs(free.yaw)+Math.abs(free.pitch)>.001?center:[0,0,0];
   const transform=([a,b,c],dx=0,dy=0,dz=0)=>{
    const d=rotatePart([a+dx-pivot[0],b+dy-pivot[1],c+dz-pivot[2]],free.pitch,-free.yaw,spin);
    const q=d[0]+pivot[0]+p.x,u=d[1]+pivot[1]+p.y,v=d[2]+pivot[2]+p.z;
    const xx=cy*q+sy*v,zz=cy*v-sy*q,yy=cx*u-sx*zz,z=cx*zz+sx*u;
    return [cr*xx-sr*yy,sr*xx+cr*yy,z];
   };
   const [gx,gy,gz]=GRAB[m.name].point;
   const project=q=>{const [x,y]=screen(q);return [x+free.x*w,y+free.y*h];};
   const [px,py]=project(transform([gx,gy-3.3,gz+4.5]));
   pts.push({key:m.name,x:px*frame.clientWidth/w,y:py*frame.clientHeight/h,detached:partDetached(free,amt)});
   const vs=m.p.map(v=>transform(v)), pixels=vs.map(project);
   const look=viewSurface(m.name,s.view,s.bright,s.real),base=look.color;
   const alpha=skull&&detached?Math.max(.72,look.alpha):look.alpha;
   const pieces=skull&&burst>.001?Array.from({length:8},(_,sector)=>({offset:shellOffset(sector,burst),verts:[],pixels:[]})):null;
   for(let face=0;face<m.f.length;face++){
    const [i,j,k]=m.f[face];
    let a=vs[i],b=vs[j],c=vs[k],ap=pixels[i],bp=pixels[j],cp=pixels[k];
    if(pieces){
     const piece=pieces[sectors[face]];
     for(const v of [i,j,k])if(!piece.verts[v]){
      const q=transform(m.p[v],...piece.offset);
      piece.verts[v]=q;piece.pixels[v]=project(q);
     }
     a=piece.verts[i];b=piece.verts[j];c=piece.verts[k];
     ap=piece.pixels[i];bp=piece.pixels[j];cp=piece.pixels[k];
    }
    const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
    const faceArea=(bp[0]-ap[0])*(cp[1]-ap[1])-(bp[1]-ap[1])*(cp[0]-ap[0]);
    if(!Number.isFinite(faceArea)||Math.abs(faceArea)<.025||(s.live?faceArea<=0:faceArea>=0))continue;
    const l=Math.hypot(nx,ny,nz)||1,d=Math.max(0,(.32*nx+.49*ny+.8*nz)/l),rim=Math.pow(1-Math.min(1,Math.abs(nz)/l),1.65);
    const shade=(s.aimedKey===m.name?.67:s.view==="radiograph"?.43:.50)+.46*d;
    const tone=Math.max(.14,Math.min(1.3,look.brightness*(shade+(s.view==="radiograph"?rim*.46:rim*.09))));
    polys.push({name:m.name,a:ap,b:bp,c:cp,z:depth(a)+depth(b)+depth(c),color:"rgb("+Math.round(base[0]*tone)+","+Math.round(base[1]*tone)+","+Math.round(base[2]*tone)+")",alpha:Math.min(1,alpha+rim*look.edge),edge:s.view==="radiograph"?.75:.48});
   }
  }
  polys.sort((a,b)=>a.z-b.z);lastPolys=polys;targets(pts);ctx.clearRect(0,0,w,h);
  for(const p of polys){
   ctx.globalAlpha=p.alpha;ctx.fillStyle=ctx.strokeStyle=p.color;ctx.lineWidth=p.edge;
   ctx.beginPath();p0(p.a);p0(p.b);p0(p.c);ctx.closePath();ctx.fill();ctx.stroke();
  }
  ctx.globalAlpha=1;renderCost=renderCost*.78+(performance.now()-began)*.22;
  function p0([x,y]){ctx.lineTo(x,y);}
 }
 requestAnimationFrame(draw);
 return (x,y)=>{
  const sx=x*canvas.width/frame.clientWidth,sy=y*canvas.height/frame.clientHeight;
  for(let i=lastPolys.length-1;i>=0;i--){
   const p=lastPolys[i];if(pointInTri(sx,sy,p.a,p.b,p.c))return p.name;
  }
  return null;
 };
}
