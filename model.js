import * as THREE from 'three';
import {finishSurface,finishFloor,finishSoftFurnishings} from './surfaces.js';
import { furnish } from './furniture.js';
import { buildShell } from './shell.js';

export const rooms = [
  {id:'living',name:'Living room',area:21,kind:'Lounge',floor:'limestone',poly:[[619,533],[1242,533],[1242,1010],[619,1010]],eye:[664,777],aim:[1040,757]},
  {id:'bed1',name:'Principal bedroom',area:18,kind:'Sleeping',floor:'oak',poly:[[47,38],[579,38],[579,533],[47,533]],eye:[430,396],aim:[91,274]},
  {id:'bed2',name:'Second bedroom',area:15,kind:'Sleeping',floor:'oak',poly:[[795,38],[1242,38],[1242,533],[795,533]],eye:[924,398],aim:[1050,120]},
  {id:'kitchen',name:'Kitchen',area:10,kind:'Cooking',floor:'limestone',poly:[[47,743],[619,743],[619,1010],[47,1010]],eye:[490,927],aim:[155,782]},
  {id:'store',name:'Store',area:3,kind:'Storage',floor:'terrazzo',poly:[[47,1010],[339,1010],[339,1170],[47,1170]],eye:[248,1040],aim:[98,1110]},
  {id:'bath1',name:'Principal shower room',area:2,kind:'Walk-in shower',floor:'terrazzo',poly:[[47,533],[387,533],[387,743],[47,743]],eye:[117,683],aim:[346,614]},
  {id:'bath2',name:'Second shower room',area:3,kind:'Walk-in shower',floor:'terrazzo',poly:[[579,38],[795,38],[795,338],[579,338]],eye:[735,298],aim:[640,87]},
  {id:'lobby1',name:'Entry lobby',area:2,kind:'Circulation',floor:'limestone',poly:[[488,533],[619,533],[619,743],[488,743]],eye:[545,644],aim:[578,540]},
  {id:'lobby2',name:'Bedroom lobby',area:2,kind:'Circulation',floor:'limestone',poly:[[579,338],[795,338],[795,533],[579,533]],eye:[691,475],aim:[810,470]},
  {id:'wc',name:'Visitor WC',kind:'Guest washroom',floor:'terrazzo',poly:[[387,533],[488,533],[488,743],[387,743]],eye:[458,623],aim:[427,557],pitch:-.74},
  {id:'balcony',name:'Balcony',kind:'Outdoor living',floor:'terracotta',poly:[[339,1010],[1242,1010],[1242,1170],[339,1170]],eye:[807,1090],aim:[1110,1055]}
];
export const finishes={
 limestone:{name:'Honed limestone',tone:'#d9c9ae'},oak:{name:'Natural oak',tone:'#af8256'},
 terrazzo:{name:'Sand terrazzo',tone:'#c6bba8'},terracotta:{name:'Fired terracotta',tone:'#b97451'}
};
export const mx = x=>(x-47)/115, mz=y=>(y-38)/115;
export const layers=['base','floor','walls','furniture','ceiling'];
const palette={plaster:'#eee5d5',trim:'#e4d9c4',oak:'#bd936a',walnut:'#775137',cream:'#e9dfcb',linen:'#d7c4a6',sage:'#83917a',clay:'#ac735b',brass:'#ac8b54',black:'#383936',stone:'#d2c2ac',white:'#f6f2e8',metal:'#747a77',glass:'#b8d8d5',leaf:'#557052',soil:'#57483b',ceramic:'#efeadd',blocks:'#b7d6ce',concrete:'#a39987'};

function grain(seed=12){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
export function makeFinish(id) {
 const canvas=document.createElement('canvas'); canvas.width=canvas.height=384;
 const c=canvas.getContext('2d'), rand=grain(13), v=384;
 c.fillStyle=finishes[id].tone;c.fillRect(0,0,v,v);
 if(id==='oak'){
   for(let row=0;row<9;row++){
     const y=row*v/9;
     c.fillStyle='rgba(91,50,24,'+(rand()*.12)+')';c.fillRect(0,y,v,v/9);
     for(let j=0;j<12;j++){
       const start=rand()*v, yy=y+rand()*v/9;c.beginPath();c.moveTo(start,yy);
       c.bezierCurveTo(start+24,yy+rand()*2,start+40,yy-2,start+50+rand()*120,yy);
       c.strokeStyle=rand()>.48?'rgba(239,203,149,.17)':'rgba(92,61,38,.13)';c.lineWidth=.45+rand();c.stroke();
     }
     c.fillStyle='#947551';c.fillRect(0,y,v,1.1); c.fillRect((row*143)%v,y,1,v/9);
   }
 }else{
   for(let i=0;i<(id==='terrazzo'?3600:300);i++){
     const x=rand()*v,y=rand()*v,r=rand()*(id==='terrazzo'?2.8:1.35)+.25;
     c.fillStyle=rand()>.51?'rgba(255,248,224,'+(id==='terrazzo'?.65:.17)+')':'rgba(80,58,49,'+(id==='terrazzo'?.26:.09)+')';
     c.beginPath();c.moveTo(x,y);c.lineTo(x+r*1.9,y-r*.3);c.lineTo(x+r,y+r);c.closePath();c.fill();
   }
   c.strokeStyle=id==='terracotta'?'#ceae8c':'rgba(117,108,90,.24)';c.lineWidth=1.3;
   for(const n of [0,192,384]){c.beginPath();c.moveTo(n,0);c.lineTo(n,v);c.moveTo(0,n);c.lineTo(v,n);c.stroke()}
 }
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=8;
 const m=new THREE.MeshStandardMaterial({map:texture,roughness:.82});m.name=finishes[id].name;finishFloor(m,id);return m;
}
export function buildModel(){
 const root=new THREE.Group();root.name='Mararaba Apartment — A03 concept';
 root.userData={units:'metres',status:'Concept only. Plan proportions inferred. Apartment only. Host building and elevations unverified.'};
 const buckets={}, groups=[], materials={},floors={},finishMats={};
 for(const layer of layers){const g=new THREE.Group();g.name=layer;root.add(g);buckets[layer]=g}
 function mat(key){
   if(materials[key])return materials[key];
   const translucent=key==='glass'||key==='blocks';
   const m=new THREE.MeshStandardMaterial({color:palette[key]||'#c9bfad',roughness:translucent?.18:.72,metalness:['brass','metal'].includes(key)?.53:.02,transparent:translucent,opacity:key==='blocks'?.63:translucent?.27:1,depthWrite:!translucent}); if(['oak','walnut'].includes(key)){finishSurface(m,'wood',.20);m.roughness=.43}
   if(key==='plaster'){finishSurface(m,'plaster',.11);m.roughness=.91}
   if(key==='stone'){finishSurface(m,'limestone',.21);m.roughness=.38}
   if(key==='linen')finishSurface(m,'linen',.3);
   if(['black','metal','brass'].includes(key))m.roughness=key==='black'?.36:.25;
   if(['white','ceramic'].includes(key))m.roughness=.27;
   m.name=key;return materials[key]=m;
 }
 function group(roomId,name,layer='furniture'){
   const g=new THREE.Group();g.name=name;g.userData={roomId,layer};buckets[layer].add(g);groups.push(g);return g;
 }
 for(const [id] of Object.entries(finishes))finishMats[id]=makeFinish(id);
 for(const room of rooms){
   const pts=room.poly.map(([x,y])=>new THREE.Vector2(mx(x),mz(y)));
   const triangles=THREE.ShapeUtils.triangulateShape(pts,[]);
   const p=[],uv=[];
   for(const t of triangles){for(const i of t.slice().reverse()){
     const {x,y:z}=pts[i];p.push(x,.003,z);uv.push(x/1.6,z/1.6)
   }}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
   const floor=new THREE.Mesh(geo,finishMats[room.floor]);floor.name=room.name+' • floor finish';floor.receiveShadow=true;
   group(room.id,room.name,'floor').add(floor);floors[room.id]=floor;
 }
 buildShell({group,mat});furnish({group,mat});finishSoftFurnishings(root);
 root.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=!o.material.transparent}});
 return {root,buckets,groups,materials,floors,finishMats};
}
