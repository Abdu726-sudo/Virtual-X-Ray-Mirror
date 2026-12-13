// Failed ES module imports may remain cached for the life of the page.
// Change the URL on retry without sending traffic to a third-party CDN.
export function makeRendererLoader(load, asset, {limit=12000, now=Date.now}={}){
 let attempt=0, pending=null;
 const run=async()=>{
  for(let i=0;i<2;i++){
   const url=new URL(asset), n=attempt++;
   if(n)url.searchParams.set('retry',now()+'-'+n);
   let timer;
   try {
    return await Promise.race([
     Promise.resolve().then(()=>load(url.href)),
     new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('3D renderer download timed out')),limit);})
    ]);
   }catch(error){
    if(i===1)throw Error('3D renderer could not download. Check your connection and press Retry AI.',{cause:error});
   }finally{clearTimeout(timer);}
  }
 };
 return ()=>pending??=run().catch(error=>{pending=null;throw error;});
}
