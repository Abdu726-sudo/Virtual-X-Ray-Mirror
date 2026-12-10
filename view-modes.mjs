export const VIEWS={
 radiograph:{label:'Radiograph',style:'xray',real:.08,skull:true,brain:true,muscles:true,eyes:true,outline:true,filter:'grayscale(1) brightness(.48) contrast(1.10)'},
 anatomy:{label:'Anatomy',style:'solid',real:.03,skull:true,brain:true,muscles:false,eyes:true,outline:true,filter:'none'},
 mixed:{label:'Mixed reality',style:'xray',real:.65,skull:true,brain:false,muscles:false,eyes:true,outline:true,filter:'none'},
};
export function activeView(s){return s.style==='solid'?'anatomy':s.real>=.36?'mixed':'radiograph';}
export function anatomyLayer(key){
 return key==='cranium'||key==='jaw'?'skull':key==='hindbrain'||key==='cerebrum'?'brain':key;
}
export function partIsVisible(layers,key){return Boolean(layers[anatomyLayer(key)]);}
export function viewSurface(key,style,brightness=1,real=.06){
 const bone=anatomyLayer(key)==='skull', skull=key==='cranium';
 if(style==='radiograph'){
  const color=bone?[191,227,255]:key==='cerebrum'?[255,159,192]:key==='hindbrain'?[255,195,122]:key==='eyes'?[255,243,168]:[255,107,94];
  return {color,alpha:skull?.39:bone?.79:key==='muscles'?.43:.81,edge:bone?.33:.15,brightness};
 }
 const color=bone?[237,224,192]:key==='cerebrum'?[255,138,167]:key==='hindbrain'?[175,136,242]:key==='eyes'?[255,219,130]:[233,110,98];
 if(style==='anatomy'){
  const solid=bone?[233,226,207]:key==='eyes'?[244,244,238]:key==='muscles'?[181,69,60]:key==='cerebrum'?[226,163,157]:[214,173,132];
  return {color:solid,alpha:1,edge:0,brightness};
 }
 return {color,alpha:(skull?.52:bone?.80:.78)*(1-.47*real),edge:.20,brightness};
}
