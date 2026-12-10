// Thresholded bilateral blink pair. Holding eyes closed does not count.
export function blinkPair(){
  let opened=true, closedAt=-Infinity, last=-Infinity;
  return (l,r,t)=>{
    if (!Number.isFinite(l)||!Number.isFinite(r)) {opened=true;last=-Infinity;return false;}
    if(opened && Math.min(l,r)>.48){opened=false;closedAt=t;}
    if(!opened && Math.max(l,r)<.24){
      opened=true;
      if(t-closedAt<37 || t-closedAt>370){last=-Infinity;return false;}
      if(t-last>=115 && t-last<=720){last=-Infinity;return true;}
      last=t;
    }
    return false;
  };
}
export function heldPalm(){
  let since=-1, released=-1, latched=false;
  return (palm,t)=>{
    if(palm){
      if(since<0)since=t;
      released=-1;
      if(!latched && t-since>=380){latched=true;return true;}
    } else {
      since=-1;
      if(released<0)released=t;
      if(t-released>=250)latched=false;
    }
    return false;
  };
}
