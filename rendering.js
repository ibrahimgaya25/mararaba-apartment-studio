import * as T from 'three';
import lightAtlas from './visuals/room-light.jpg';
import gardenUrl from './visuals/garden.jpg';
import {DenoiseMaterial,GradientEquirectTexture,WebGLPathTracer} from 'three-gpu-pathtracer';

export async function gardenBackground(){
 const texture=await new T.TextureLoader().loadAsync(gardenUrl);
 texture.name='Illustrative neighbourhood backdrop';texture.colorSpace=T.SRGBColorSpace;
 texture.mapping=T.EquirectangularReflectionMapping;return texture;
}

// Sample colour and the relative brightness of windows from each concept panorama.
export async function roomEnvironments(){
 const image=new Image();image.src=lightAtlas;await image.decode();
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),probes={};
 const ids=['living','bed1','bed2','kitchen','store','bath1','bath2','lobby1','lobby2','wc','balcony'];
 ids.forEach((id,index)=>{
   ctx.drawImage(image,0,index*128,256,128,0,0,256,128);
   const pixels=ctx.getImageData(0,0,256,128).data;
   const values=new Uint16Array(pixels.length),colour=new T.Color();
   for(let i=0;i<pixels.length;i+=4){
     colour.setRGB(pixels[i]/255,pixels[i+1]/255,pixels[i+2]/255,T.SRGBColorSpace);
     const peak=Math.max(colour.r,colour.g,colour.b);
     colour.multiplyScalar(1.4+4*Math.pow(peak,5));
     values[i]=T.DataUtils.toHalfFloat(colour.r);values[i+1]=T.DataUtils.toHalfFloat(colour.g);
     values[i+2]=T.DataUtils.toHalfFloat(colour.b);values[i+3]=0x3c00;
   }
   const map=new T.DataTexture(values,256,128,T.RGBAFormat,T.HalfFloatType);
   map.mapping=T.EquirectangularReflectionMapping;map.flipY=true;map.needsUpdate=true;probes[id]=map;
 });
 return probes;
}

export function daylightEnvironment(){
 const sky=new GradientEquirectTexture(128);
 sky.topColor.set('#c6e1fa').multiplyScalar(1.75);
 sky.bottomColor.set('#968274').multiplyScalar(.45);
 sky.exponent=.8;sky.update();return sky;
}

export function addCeilingLights(model){
 const mount=new T.Group();mount.name='Concept ceiling lighting';model.buckets.ceiling.add(mount);
 const trim=new T.MeshStandardMaterial({name:'Downlight trim',color:0xe9dfcf,roughness:.34});
 const lens=new T.MeshStandardMaterial({name:'Warm recessed diffuser',color:0xffefd7,emissive:0xffdbac,emissiveIntensity:2.2});
 const housing=new T.CylinderGeometry(.077,.077,.012,24);
 const diffuser=new T.CylinderGeometry(.056,.056,.008,24);
 const positions=[
   ['Living room',6.78,5.42],['Living room',9.46,6.94],['Principal bedroom',1.82,2.24],
   ['Second bedroom',8.34,2.19],['Kitchen',2.68,7.44],['Store',1.42,9.28],
   ['Principal shower room',1.39,5.20],['Second shower room',5.64,1.29],
   ['Visitor WC',3.43,5.16],['Entry lobby',4.51,5.31],['Bedroom lobby',5.53,3.53],
 ];
 for(const [room,x,z] of positions){
   const fixture=new T.Group();fixture.name=room+' recessed light';fixture.position.set(x,2.891,z);mount.add(fixture);
   const bezel=new T.Mesh(housing,trim);bezel.name='Recessed trim';fixture.add(bezel);
   const face=new T.Mesh(diffuser,lens);face.name='Warm diffuser';face.position.y=-.009;fixture.add(face);
   const compact=/shower|WC|lobby|Store/.test(room);
   const light=new T.SpotLight(0xffe1b9,compact?5:11,compact?3.2:5.0,1.18,.9,2);
   light.rotation.x=-Math.PI/2;light.target.name='Downlight beam direction';light.target.position.set(0,0,-1);light.add(light.target);
   light.name=room+' warm light';light.position.y=-.10;fixture.add(light);
 }
}

export function createProgressiveRenderer(renderer,scene,eye,reflection,grid,onFailure){
 let tracer=null,enabled=false,geometryDirty=true,cameraDirty=true,readyAt=0,lightKey='';
 const localLights=[];
 scene.traverse(o=>{if(o.isSpotLight)localLights.push(o)});
 const lightPosition=new T.Vector3();
 function syncScene(camera,regenerate){
   // In a room, spend direct-light samples on adjacent fixtures. Daylight is always sampled.
   const active=camera.isPerspectiveCamera?localLights.filter(l=>l.visible)
     .map(l=>({l,d:l.getWorldPosition(lightPosition).distanceTo(camera.position)}))
     .sort((a,b)=>a.d-b.d).slice(0,3).map(a=>a.l):localLights.filter(l=>l.visible);
   const nextKey=active.map(l=>l.id).sort().join(',');
   if(!regenerate&&nextKey===lightKey)return;
   const hidden=localLights.filter(l=>l.visible&&!active.includes(l));
   hidden.forEach(l=>l.visible=false);
   try{if(regenerate)tracer.setScene(scene,camera);else tracer.updateLights()}
   finally{hidden.forEach(l=>l.visible=true)}
   lightKey=nextKey;
 }
 const status=document.getElementById('renderStatus');
 function invalidate(geometry){
   geometryDirty||=geometry;cameraDirty=true;readyAt=performance.now()+190;
 }
 function enable(value){
   enabled=value;status.hidden=!enabled;
   if(!enabled)return;
   if(!renderer.extensions.has('EXT_color_buffer_float')){fail();return}
   status.textContent='Preparing realistic lighting…';invalidate(true);
 }
 function fail(){
   enabled=false;status.hidden=true;onFailure();
 }
 function draw(now,dirty){
   if(!enabled)return false;
   if(now<readyAt){
     if(dirty)renderer.render(scene,eye());
     return true;
   }
   if(document.querySelector('dialog[open]'))return true;
   try{
     if(!tracer){
       tracer=new WebGLPathTracer(renderer);
       tracer.textureSize.set(512,512);tracer.bounces=5;tracer.filterGlossyFactor=.55;
       tracer.tiles.set(2,2);tracer.renderScale=.67/renderer.getPixelRatio();
       tracer.minSamples=3;tracer.fadeDuration=180;tracer.renderDelay=0;
       const denoise=new DenoiseMaterial({sigma:2.6,kSigma:1.3,threshold:.28});
       tracer.renderToCanvasCallback=(target,webgl,quad)=>{
         const original=quad.material,autoClear=webgl.autoClear;
         // Keep the clear material view underneath while noisy early samples converge.
         const blend=Math.min(1,tracer.samples/64);
         if(blend<1)webgl.render(scene,eye());
         denoise.map=target.texture;denoise.opacity=original.opacity*blend;denoise.blending=T.NormalBlending;
         denoise.transparent=true;denoise.threshold=tracer.samples<32?.44:.19;
         quad.material=denoise;webgl.autoClear=false;
         try{quad.render(webgl)}finally{quad.material=original;webgl.autoClear=autoClear}
       };
     }
     if(geometryDirty){
       const wasVisible=reflection.visible,hadGrid=grid.visible;reflection.visible=false;grid.visible=false;
       try{syncScene(eye(),true)}finally{reflection.visible=wasVisible;grid.visible=hadGrid}
       geometryDirty=false;cameraDirty=false;
     }else if(cameraDirty){tracer.setCamera(eye());syncScene(eye(),false);cameraDirty=false}
     if(tracer.samples<128){
       tracer.renderSample();
       const samples=Math.floor(tracer.samples);
       status.textContent=samples>=128?'Realistic lighting · complete':samples<1?'Preparing realistic lighting…':'Refining light · '+samples+' / 128';
     }
   }catch(error){console.warn('Realistic lighting unavailable',error);fail();renderer.render(scene,eye())}
   return true;
 }
 return {enable,invalidate,draw};
}
