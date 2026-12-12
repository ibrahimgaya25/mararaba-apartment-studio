import * as T from 'three';
import atlasUrl from './visuals/material-atlas.jpg';

const surfaces={};

export async function loadSurfaces(){
 const image=new Image();image.src=atlasUrl;await image.decode();
 const tileSize=512,sourceWidth=image.width/2,sourceHeight=image.height/2;
 for(const [index,id] of ['wood','limestone','linen','wool'].entries()){
   const tile=document.createElement('canvas');tile.width=tile.height=tileSize;
   const ctx=tile.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(image,(index%2)*sourceWidth+3,Math.floor(index/2)*sourceHeight+3,
     sourceWidth-6,sourceHeight-6,0,0,tileSize,tileSize);
   const pixels=ctx.getImageData(0,0,tileSize,tileSize);
   const luminance=new Float32Array(tileSize*tileSize);
   let sum=0;
   for(let i=0;i<luminance.length;i++){
     const p=i*4;
     luminance[i]=(pixels.data[p]*.2126+pixels.data[p+1]*.7152+pixels.data[p+2]*.0722)/255;
     sum+=luminance[i];
   }
   const mean=sum/luminance.length;
   const normalCanvas=document.createElement('canvas');normalCanvas.width=normalCanvas.height=tileSize;
   const nctx=normalCanvas.getContext('2d'),normals=nctx.createImageData(tileSize,tileSize);
   for(let y=0;y<tileSize;y++)for(let x=0;x<tileSize;x++){
     const i=y*tileSize+x,p=i*4;
     const tone=225+(luminance[i]-mean)*190;
     pixels.data[p]=pixels.data[p+1]=pixels.data[p+2]=tone;
     const dx=luminance[y*tileSize+(x+1)%tileSize]-luminance[y*tileSize+(x+tileSize-1)%tileSize];
     const dy=luminance[((y+1)%tileSize)*tileSize+x]-luminance[((y+tileSize-1)%tileSize)*tileSize+x];
     const nx=-dx*1.5,ny=dy*1.5,len=Math.hypot(nx,ny,1);
     normals.data.set([(nx/len+1)*127.5,(ny/len+1)*127.5,(1/len+1)*127.5,255],p);
   }
   ctx.putImageData(pixels,0,0);nctx.putImageData(normals,0,0);
   function texture(canvas,color){
     const t=new T.CanvasTexture(canvas);t.name=id+(color?' grain':' normal');t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
     t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.anisotropy=8;
     if(id==='wool'||id==='linen')t.repeat.set(3,3);
     return t;
   }
   surfaces[id]={color: texture(tile,true),normal:texture(normalCanvas,false)};
   if(id==='limestone'){
     // A fine matte finish with low contrast and shallow relief at grazing angles.
     const plaster=ctx.getImageData(0,0,tileSize,tileSize);
     for(let i=0;i<luminance.length;i++){
       const v=246+(luminance[i]-mean)*61;
       plaster.data[i*4]=plaster.data[i*4+1]=plaster.data[i*4+2]=v;
     }
     const swatch=document.createElement('canvas');swatch.width=swatch.height=tileSize;
     swatch.getContext('2d').putImageData(plaster,0,0);
     surfaces.plaster={color:texture(swatch,true),normal:surfaces.limestone.normal};
   }
 }
}

export function finishSurface(material,id,strength=.24){
 const s=surfaces[id];material.map=s.color;material.normalMap=s.normal;
 material.normalScale.setScalar(strength);return material;
}

export function finishFloor(material,id){
 const surface=surfaces[id==='oak'?'wood':'limestone'];
 const c=material.map.image.getContext('2d');c.save();c.globalCompositeOperation='multiply';
 const rows=id==='oak'?9:2,cols=id==='oak'?1:2,size=c.canvas.width;
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   c.save();const w=size/cols,h=size/rows;c.translate(col*w,row*h);
   c.beginPath();c.rect(0,0,w,h);c.clip();
   if((row+col)%2){c.translate(w,h);c.rotate(Math.PI)}
   c.globalAlpha=id==='oak'?.95:.8;
   // Offset the grain from plank to plank and change the cut across adjacent tiles.
   c.drawImage(surface.color.image,23+row*7,13+col*25,365,350,0,0,w,h);
   c.restore();
 }
 c.restore();
 material.map.needsUpdate=true;material.normalMap=surface.normal;material.normalScale.setScalar(.24);
 material.roughness=id==='oak'?.52:id==='limestone'?.48:.78;
}

export function finishSoftFurnishings(root){
 const fabricMaterials=new Map();
 root.traverse(o=>{
   if(!o.isMesh)return;
   const wool=/^(Wool field|Woven field|Folded bed throw|Draped woven throw)$/.test(o.name);
   const cloth=/cushion|Padded headboard|Pillow|sheet|Linen (duvet|seat|sham|shade)|upholster|Loose back/i.test(o.name);
   if(!wool&&!cloth)return;
   const key=o.material.uuid+(wool?'wool':'linen');
   if(!fabricMaterials.has(key)){
     const m=new T.MeshPhysicalMaterial();
     T.MeshStandardMaterial.prototype.copy.call(m,o.material);
     m.sheen=wool?.28:.46;m.sheenColor.copy(m.color);m.sheenRoughness=.84;
     m.name=(o.material.name||o.name)+(wool?' · wool':' · linen');
     finishSurface(m,wool?'wool':'linen',wool?.55:.32);m.roughness=.89;
     fabricMaterials.set(key,m);
   }
   o.material=fabricMaterials.get(key);
 });
}
