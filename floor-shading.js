import * as T from 'three';

// A shared plan-space occlusion map grounds fittings and furniture. Only edits
// update the map; walking and turning reuse it.
export function installFloorShading(model){
 const span=11,res=512,scale=res/span;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=res;
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
 texture.name='Soft floor contact shading';texture.flipY=false;texture.channel=1;
 for(const floor of Object.values(model.floors)){
   const position=floor.geometry.attributes.position,coords=[];
   for(let i=0;i<position.count;i++)coords.push(position.getX(i)/span,position.getZ(i)/span);
   floor.geometry.setAttribute('uv1',new T.Float32BufferAttribute(coords,2));
 }
 for(const material of Object.values(model.finishMats)){material.aoMap=texture;material.aoMapIntensity=.85}
 const wallBounds=[];
 model.buckets.walls.traverse(o=>{
   if(!o.isMesh||o.material.name!=='plaster')return;
   const box=new T.Box3().setFromObject(o);
   if(box.min.y<.10&&box.max.y>.4)wallBounds.push(box);
 });
 const footprints=[];
 model.buckets.furniture.traverse(o=>{
   if(!o.isMesh)return;
   if(/Recessed timber (foot|plinth)|Chaise plinth|Wardrobe carcass|Recessed kickboard|Credenza body|Set-back plinth|Turned pedestal/.test(o.name))footprints.push(o);
 });
 function stamp(x,z,w,d,yaw,blur,alpha){
   ctx.save();ctx.translate(x*scale,z*scale);ctx.rotate(-yaw);
   ctx.filter='blur('+blur+'px)';ctx.fillStyle='rgba(0,0,0,'+alpha+')';
   ctx.fillRect(-w*scale/2,-d*scale/2,w*scale,d*scale);ctx.restore();
 }
 return function update(){
   ctx.fillStyle='white';ctx.fillRect(0,0,res,res);
   for(const b of wallBounds)stamp((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2,b.max.x-b.min.x,b.max.z-b.min.z,0,3,.50);
   if(model.buckets.furniture.visible){
     model.root.updateMatrixWorld(true);
     for(const mesh of footprints){
       mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox;
       const center=mesh.localToWorld(b.getCenter(new T.Vector3())),size=b.getSize(new T.Vector3()).multiply(mesh.getWorldScale(new T.Vector3()));
       const axis=new T.Vector3(1,0,0).transformDirection(mesh.matrixWorld);
       stamp(center.x,center.z,size.x+.09,size.z+.09,Math.atan2(-axis.z,axis.x),4,.65);
     }
   }
   texture.needsUpdate=true;
 };
}
