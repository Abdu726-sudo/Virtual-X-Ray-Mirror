// Renders the bundled anatomical hand surfaces on Canvas even if WebGL is off.
let setup;
export function loadHandSurfaces(){
 if(!setup)setup=fetch(new URL('./assets/hand-surfaces.json',import.meta.url))
 .then(r=>{if(!r.ok)throw Error('3-D hand surfaces could not load');return r.json();})
 .catch(e=>{setup=null;throw e;});
 return setup;
}
export function paintHandVolume(ctx, surfaces, rig, bones, height, mode, opacity=1){
 const names=['hand_palm',...bones.map(([a,b])=>'hand_b_'+a+'_'+b)];
 const matrix=[rig.palm.matrix.elements,...rig.bones.map(b=>b.matrix.elements)];
 const xray=mode==='radiograph', solid=mode==='anatomy', strength=solid?.95:mode==='mixed'?.74:.92;
 const color=solid?[244,232,202]:[197,235,255];
 const rows=[];
 for(let i=0;i<names.length;i++){
  const m=surfaces[names[i]],e=matrix[i];if(!m||!e)continue;
  const verts=m.p.map(([x,y,z])=>[
   e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]
  ]);
  const sign=e[0]*(e[5]*e[10]-e[9]*e[6])-e[4]*(e[1]*e[10]-e[9]*e[2])+e[8]*(e[1]*e[6]-e[5]*e[2])<0?-1:1;
  const bands=new Array(10);
  let drawn=0;
  for(const [u,v,w] of m.f){
   const a=verts[u],b=verts[v],c=verts[w];
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],ex=c[0]-a[0],ey=c[1]-a[1],ez=c[2]-a[2];
   const nx=(dy*ez-dz*ey)*sign,ny=(dz*ex-dx*ez)*sign,nz=(dx*ey-dy*ex)*sign;
   if(!(nz>.015))continue;
   const length=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
   const shade=xray?(1-nz/length)**1.5:.4+.6*(.29*nx+.53*ny+.79*nz)/length;
   const band=Math.max(0,Math.min(9,Math.round(shade*9)));
   const path=bands[band]??(bands[band]=new Path2D());path.moveTo(a[0],height-a[1]);path.lineTo(b[0],height-b[1]);path.lineTo(c[0],height-c[1]);path.closePath();drawn++;
  }
  if(drawn)rows.push({bands,z:e[14]+e[2]*.36});
 }
 rows.sort((a,b)=>a.z-b.z);
 ctx.save();ctx.globalAlpha=strength*opacity;ctx.lineWidth=.40;ctx.lineJoin='round';
 for(const {bands} of rows)for(let b=0;b<bands.length;b++){
  if(!bands[b])continue;
  const s=(solid?.42:.36)+(solid?.57:.64)*b/9;
  if(xray){
   const level=b/9, alpha=.11+.85*level;
   const fill='rgba('+[Math.round(112+112*level),Math.round(180+68*level),255,alpha].join(',')+')';
   ctx.fillStyle=ctx.strokeStyle=fill;
   if(b>=7){ctx.shadowColor='rgba(109,196,255,.45)';ctx.shadowBlur=2;}else ctx.shadowBlur=0;
   ctx.fill(bands[b]);ctx.stroke(bands[b]);
  } else {
   const fill='rgb('+color.map(ch=>Math.round(ch*s)).join(',')+')';
   ctx.fillStyle=ctx.strokeStyle=fill;ctx.fill(bands[b]);ctx.stroke(bands[b]);
  }
 }
 ctx.restore();
 return rows.length;
}
