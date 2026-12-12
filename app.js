import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {buildModel,rooms,finishes,mx,mz} from './model.js';
import {installIcons} from './icons.js';
import {installFloorShading} from './floor-shading.js';
import {loadSurfaces} from './surfaces.js';
import {roomEnvironments,gardenBackground,daylightEnvironment,addCeilingLights,createProgressiveRenderer} from './rendering.js';
import {initGallery} from './gallery.js';
import {initNotes} from './notes.js';

const $=id=>document.getElementById(id);
const all=s=>[...document.querySelectorAll(s)];
installIcons();initNotes();initGallery();
function message(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(message.timer);message.timer=setTimeout(()=>$('toast').classList.remove('show'),2600)}
Promise.all([loadSurfaces(),gardenBackground(),roomEnvironments()]).then(([,garden,probes])=>start(garden,probes)).catch(error=>{$('modelError').hidden=false;$('modelError').textContent='The 3D view could not start. Open this file in a current browser with WebGL enabled. '+error.message;console.error(error)})

function start(garden,probes){
 const canvas=$('view'),stage=$('stage');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setClearColor(0xe9ede3);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
 const scene=new T.Scene(),model=buildModel();addCeilingLights(model);scene.add(model.root);model.root.updateMatrixWorld(true);
 const updateFloorShading=installFloorShading(model);updateFloorShading();
 const studioBackground=new T.Color(0xe9ede3);const studioLight=daylightEnvironment();scene.environment=studioLight;scene.environmentIntensity=.43;scene.background=studioBackground;
 // The exported glass uses a polished material. Walkthroughs add a live planar reflection.
 const glass=model.root.getObjectByName('Dressing mirror glass');
 const dressingReflection=new Reflector(glass.geometry,{color:0xbac2c3,textureWidth:512,textureHeight:512,clipBias:.001,multisample:0});
 glass.matrixWorld.decompose(dressingReflection.position,dressingReflection.quaternion,dressingReflection.scale);
 dressingReflection.translateZ(.001);
 scene.add(dressingReflection);
 const ambient=new T.HemisphereLight(0xf9f6ee,0xc5c1b4,1.30);scene.add(ambient);
 const sun=new T.DirectionalLight(0xffe5c2,3.15);sun.position.set(-3,6,18);sun.target.position.set(5,0,5);scene.add(sun,sun.target);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.5,far:50});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.016;sun.shadow.bias=-.00023;
 const fill=new T.DirectionalLight(0xe7efff,.72);fill.position.set(9,12,-6);scene.add(fill);
 const ground=new T.Mesh(new T.PlaneGeometry(400,400),new T.MeshStandardMaterial({color:0xcbd5c7,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.292;ground.receiveShadow=true;scene.add(ground);
 // A fine drawing grid grounds the study while keeping the exterior independent of site terrain.
 const grid=new T.GridHelper(160,160,0x9ca993,0xa9b6a3);grid.position.y=-.289;grid.material.transparent=true;grid.material.opacity=.16;scene.add(grid);
 const ortho=new T.OrthographicCamera(-9,9,9,-9,.05,180),walkCam=new T.PerspectiveCamera(68,1,.035,120);
 const orbit=new OrbitControls(ortho,canvas);orbit.enableDamping=false;orbit.minZoom=.45;orbit.maxZoom=6;orbit.maxPolarAngle=Math.PI*.491;orbit.minPolarAngle=.001;
 orbit.mouseButtons={LEFT:T.MOUSE.ROTATE,MIDDLE:T.MOUSE.DOLLY,RIGHT:T.MOUSE.PAN};
 const state={room:'living',view:'interior',mode:'orbit',roof:false,wall:1.05,furn:true,labels:false,realLight:false,finishes:Object.fromEntries(rooms.map(r=>[r.id,r.floor]))};
 const stick={pointer:null,x:0,y:0};
 const eye=()=>state.mode==='walk'?walkCam:ortho;
 const room=()=>rooms.find(r=>r.id===state.room);
 let dirty=true, yaw=0,pitch=0,drag=null,selected=false,saveTimer=0;
 const progressive=createProgressiveRenderer(renderer,scene,eye,dressingReflection,grid,()=>{
   $('realLight').checked=false;state.realLight=false;dirty=true;message('This device could not start ray tracing. The material and daylight view is active.');
 });
 $('realLight').onchange=e=>{state.realLight=e.target.checked;progressive.enable(state.realLight);dirty=true;save()};
 const redraw=(shadow=false)=>{progressive.invalidate(shadow);dirty=true;if(shadow)renderer.shadowMap.needsUpdate=true};
 function wallRecords(){
   const result=[];model.buckets.walls.traverse(o=>{
     if(!o.isMesh)return;
     o.geometry.computeBoundingBox();const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
     result.push({o,b,min:b.min.y,max:b.max.y,scale:o.scale.y,y:o.position.y})
   });return result;
 }
 const walls=wallRecords();
 function cutWalls(h){
   for(const rec of walls){
     const {o,min,max,scale,y}=rec;
     o.visible=min<h-.0001;o.scale.y=scale;o.position.y=y;
     if(o.visible&&max>h&&max>min){const ratio=(h-min)/(max-min);o.scale.y=scale*ratio;o.position.y=y-(max-h)/2}
   }
 }
 // Retain placement IDs used by previously saved viewer settings.
 const nextPlacementId={bed1:0,bed2:1,living:2,kitchen:6,store:7,balcony:8};
 const movable=[];
 for(const g of model.groups.filter(g=>g.userData.layer==='furniture')){
   for(const o of g.children){
     if(!['L-shaped sectional','Pair of low tables','Upholstered bed','Woven area rug','Leafy planter','Open pantry shelving'].includes(o.name))continue;
     movable.push({o,id:g.userData.roomId+'-'+nextPlacementId[g.userData.roomId]++,room:g.userData.roomId,base:o.position.clone(),angle:o.rotation.y});
   }
 }
 function edits(){return Object.fromEntries(movable.map(m=>[m.id,[m.o.position.x-m.base.x,m.o.position.z-m.base.z,m.o.rotation.y-m.angle]]))}
 function settings(){return {schema:'mararaba-viewer/1',...state,edits:edits(),camera:{position:eye().position.toArray(),target:orbit.target.toArray(),zoom:ortho.zoom,fov:walkCam.fov,yaw,pitch}}}
 function save(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem('mararaba-a03-v1',JSON.stringify(settings()))}catch{}},400)}
 function layoutCamera(){
   const w=stage.clientWidth,h=stage.clientHeight,aspect=w/h;
   const marginTop=w<580?124:116, marginBottom=w<580?79:88;
   const center=new T.Vector3(5.20,.43,4.94);
   let direction=new T.Vector3(-.40,1.35,1).normalize();
   if(state.view==='plan')direction=new T.Vector3(0,1,.0001);
   ortho.up.set(0,1,0);ortho.position.copy(center).addScaledVector(direction,28);orbit.target.copy(center);ortho.lookAt(center);ortho.updateMatrixWorld();
   const box=new T.Box3(new T.Vector3(-.39,-.30,-.44),new T.Vector3(10.85,1.55,10.3));
   let xmax=0,ymax=0;
   for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
     const v=new T.Vector3(x,y,z).applyMatrix4(ortho.matrixWorldInverse);xmax=Math.max(xmax,Math.abs(v.x));ymax=Math.max(ymax,Math.abs(v.y));
   }
   const useH=Math.max(h*.4,h-marginTop-marginBottom);
   const fullH=Math.max(2*xmax/aspect/(w<600?.91:.88),2*ymax*h/useH*1.02);
   const shift=(marginTop-marginBottom)/2/h*fullH;
   ortho.left=-fullH*aspect/2;ortho.right=-ortho.left;ortho.top=fullH/2+shift;ortho.bottom=-fullH/2+shift;
   ortho.zoom=1;ortho.updateProjectionMatrix();orbit.update();
 }
 function resize(){
   renderer.setSize(stage.clientWidth,stage.clientHeight,false);walkCam.aspect=stage.clientWidth/stage.clientHeight;walkCam.updateProjectionMatrix();layoutCamera();redraw(true);
 }
 const collision=[];
 model.buckets.walls.traverse(o=>{if(!o.isMesh)return;
   const b=new T.Box3().setFromObject(o);
   if(b.min.y<1.15&&b.max.y>1.15&&b.max.y-b.min.y>.55&&!/Tile|joint|Jamb|Lever|handle|channel|mullion|grille|rail/i.test(o.name))collision.push(b)
 });
 function canMove(x,z){
   if(x<.14||z<.14||x>10.24||z>9.74)return false;
   return !collision.some(b=>x>b.min.x-.052&&x<b.max.x+.052&&z>b.min.z-.052&&z<b.max.z+.052)
 }
 function tintFinishes(){for(const r of rooms)model.floors[r.id].material=model.finishMats[state.finishes[r.id]]}
 function getWalk(){
   const r=room();walkCam.position.set(mx(r.eye[0]),1.56,mz(r.eye[1]));
   yaw=Math.atan2(mx(r.aim[0])-walkCam.position.x,-(mz(r.aim[1])-walkCam.position.z));pitch=r.pitch??(r.id.startsWith('bath')?-.28:-.115);look();
 }
 function look(){walkCam.rotation.order='YXZ';walkCam.rotation.set(pitch,-yaw,0,'YXZ');redraw()}
 const perimeterMat=new T.LineBasicMaterial({color:0x547d39,depthTest:false,transparent:true,opacity:.82});
 let outline=null;
 function selectRoom(id,highlight=true,relocate=true){
   if(!rooms.some(r=>r.id===id))return;
   state.room=id;selected=highlight;$('roomSelect').value=id;const r=room();
   $('roomArea').textContent=r.area?r.area+' m² · A03':'Area unlisted';$('roomType').textContent=r.kind;
   if(outline){outline.removeFromParent();outline.geometry.dispose();outline=null}
   if(highlight){outline=new T.LineLoop(new T.BufferGeometry().setFromPoints(r.poly.map(([x,z])=>new T.Vector3(mx(x),.035,mz(z)))),perimeterMat);outline.renderOrder=5;scene.add(outline)}
   const objlist=movable.filter(m=>m.room===id);$('placement').hidden=!objlist.length;$('item').replaceChildren(...objlist.map(m=>new Option(m.o.name,m.id)));
   if(state.mode==='walk'&&relocate)getWalk();
   refresh();save();
 }
 const tags=rooms.map(r=>{const el=document.createElement('span');el.className='roomtag';el.textContent=r.name;$('roomTags').append(el);
   const pos=r.poly.reduce((a,[x,z])=>a.add(new T.Vector3(mx(x),.42,mz(z))),new T.Vector3()).divideScalar(r.poly.length);return {r,el,pos}
 });
 function updateTags(){
   const show=state.labels&&state.mode==='orbit'&&!state.roof;
   $('roomTags').hidden=!show;if(!show)return;
   const placed=[];
   for(const t of tags){
     const v=t.pos.clone().project(eye()),w=t.el.offsetWidth,h=t.el.offsetHeight;
     let x=(v.x*.5+.5)*stage.clientWidth, y=(.5-v.y*.5)*stage.clientHeight;
     while(placed.some(p=>Math.abs(p.x-x)<(p.w+w)/2+2&&Math.abs(p.y-y)<h+2))y+=h+3;
     placed.push({x,y,w});t.el.style.left=x+'px';t.el.style.top=y+'px';t.el.classList.toggle('active',t.r.id===state.room)
   }
 }
 const touchScreen=matchMedia('(pointer:coarse)');
 function expandWalk(expanded,native=false){
   stage.classList.toggle('expanded',expanded);
   document.body.classList.toggle('walk-expanded',expanded);
   const button=$('walkScreen');
   button.textContent=expanded?'Exit full screen':'Full screen';
   button.setAttribute('aria-pressed',String(expanded));
   if(expanded&&native&&document.fullscreenEnabled&&!document.fullscreenElement){
     stage.requestFullscreen({navigationUI:'hide'}).catch(()=>{});
   }else if(!expanded&&document.fullscreenElement===stage){
     document.exitFullscreen().catch(()=>{});
   }
   releaseStick();
 }
 $('walkScreen').onclick=()=>expandWalk(!stage.classList.contains('expanded'),true);
 document.addEventListener('fullscreenchange',()=>{
   if(!document.fullscreenElement&&stage.classList.contains('expanded'))expandWalk(false);
 });
 function refresh(){
   const walking=state.mode==='walk';
   if(walking!==stage.classList.contains('walking')){
     expandWalk(walking&&touchScreen.matches,walking&&navigator.userActivation?.isActive);
   }
   stage.classList.toggle('walking',walking);
   scene.background=walking?garden:studioBackground;ground.visible=!walking;grid.visible=!walking;
   scene.backgroundIntensity=walking?1.18:1;
   model.buckets.ceiling.traverse(o=>{if(o.isLight)o.visible=state.roof});
   ambient.intensity=walking?.36:1.3;
   fill.intensity=walking?.28:.72;
   scene.environmentIntensity=walking?.95:.43;
   if(!walking)scene.environment=studioLight;
   $('walkCaption').textContent=room().name+' · Walkthrough';
   model.buckets.ceiling.visible=state.roof;model.buckets.furniture.visible=state.furn;
   cutWalls(state.wall);if(outline)outline.visible=selected&&!walking&&!state.roof;
   $('roof').checked=state.roof;$('wall').value=state.wall;$('wallValue').value=state.wall.toFixed(2)+' m';$('furn').checked=state.furn;$('labels').checked=state.labels;
   $('walk').classList.toggle('on',walking);$('orbit').classList.toggle('on',!walking);$('walkPad').hidden=!walking;$('walkStick').hidden=!walking;if(!walking)releaseStick();
   all('[data-view]').forEach(b=>{const on=b.dataset.view===state.view&&!walking;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
   $('walk').setAttribute('aria-pressed',walking);$('orbit').setAttribute('aria-pressed',!walking);
   $('hint').innerHTML=walking&&matchMedia('(pointer:coarse)').matches?'Left thumb to walk · Swipe the view to look':walking?'Drag to look <b>·</b> WASD or arrows to move <b>·</b> Esc to orbit':state.view==='plan'?'Drag to pan <b>·</b> Scroll to zoom <b>·</b> Click a room to select':'Drag to orbit <b>·</b> Scroll to zoom <b>·</b> Click a room to select';
   orbit.enabled=!walking;orbit.enableRotate=state.view!=='plan';orbit.mouseButtons.LEFT=state.view==='plan'?T.MOUSE.PAN:T.MOUSE.ROTATE;
   orbit.touches.ONE=state.view==='plan'?T.TOUCH.PAN:T.TOUCH.ROTATE;
   const id=state.finishes[state.room];$('materialName').textContent=finishes[id].name;$('materialDot').style.background=finishes[id].tone;
   all('[data-finish]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.finish===id));
   redraw(true);
 }
 function preset(v){
   state.mode='orbit';state.view=v;state.roof=false;state.wall=v==='plan'?.45:1.05;
   if(v==='plan')state.labels=true;
   layoutCamera();refresh();save();
 }
 for(const r of rooms)$('roomSelect').add(new Option(r.name,r.id));
 $('roomSelect').onchange=e=>selectRoom(e.target.value);
 for(const [id,f] of Object.entries(finishes)){
   const b=document.createElement('button');b.className='swatch';b.dataset.finish=id;b.title=f.name;b.setAttribute('aria-label',f.name);b.style.backgroundImage='url('+model.finishMats[id].map.image.toDataURL()+')';
   b.onclick=()=>{state.finishes[state.room]=id;tintFinishes();refresh();save()};$('swatches').append(b);
 }
 $('wall').oninput=e=>{state.wall=+e.target.value;if(state.wall<2.90)state.roof=false;refresh();save()};
 $('roof').onchange=e=>{state.roof=e.target.checked;if(state.roof)state.wall=2.9;refresh();save()};
 $('furn').onchange=e=>{state.furn=e.target.checked;refresh();updateFloorShading();save()};
 $('labels').onchange=e=>{state.labels=e.target.checked;refresh();save()};
 all('[data-view]').forEach(b=>b.onclick=()=>preset(b.dataset.view));
 $('walk').onclick=()=>{state.mode='walk';state.roof=true;state.wall=2.9;getWalk();refresh();save()};
 $('orbit').onclick=()=>{if(state.mode==='walk')preset('interior');else{orbit.mouseButtons.LEFT=T.MOUSE.ROTATE;if(state.view==='plan')preset('interior')}};
 $('fit').onclick=()=>{if(state.mode==='walk')getWalk();else layoutCamera();redraw();save()};
 function zoom(f){if(state.mode==='walk'){walkCam.fov=T.MathUtils.clamp(walkCam.fov/f,38,90);walkCam.updateProjectionMatrix()}else{ortho.zoom=T.MathUtils.clamp(ortho.zoom*f,orbit.minZoom,orbit.maxZoom);ortho.updateProjectionMatrix()}redraw();save()}
 $('zoomIn').onclick=()=>zoom(1.18);$('zoomOut').onclick=()=>zoom(1/1.18);
 orbit.addEventListener('change',()=>{redraw();save()});
 all('[data-edit]').forEach(b=>b.onclick=()=>{
   const m=movable.find(q=>q.id===$('item').value);if(!m)return;
   const act=b.dataset.edit,v=m.o.position;
   const dx=act==='right'?.1:act==='left'?-.1:0,dz=act==='down'?.1:act==='up'?-.1:0;
   if(act==='rotate')m.o.rotation.y+=Math.PI/12;else{v.x+=dx;v.z+=dz}
   updateFloorShading();redraw(true);save();
 });
 $('resetItem').onclick=()=>{const m=movable.find(q=>q.id===$('item').value);if(m){m.o.position.copy(m.base);m.o.rotation.y=m.angle;updateFloorShading();redraw(true);save()}};
 const ray=new T.Raycaster(),pointer=new T.Vector2(),down=new Map();
 canvas.addEventListener('pointerdown',e=>{down.set(e.pointerId,[e.clientX,e.clientY]);if(state.mode==='walk'&&!drag){drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}});
 canvas.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId&&state.mode==='walk'){yaw+=(e.clientX-drag.x)*.005;pitch=T.MathUtils.clamp(pitch-(e.clientY-drag.y)*.004,-1.25,1.25);drag={id:e.pointerId,x:e.clientX,y:e.clientY};look()}});
 canvas.addEventListener('pointercancel',e=>{if(drag?.id===e.pointerId)drag=null;down.delete(e.pointerId)});
 canvas.addEventListener('pointerup',e=>{
   const first=down.get(e.pointerId);down.delete(e.pointerId);if(drag?.id===e.pointerId)drag=null;
   if(state.mode==='walk'){save();return}
   if(!first||state.roof||e.button!==0||Math.hypot(e.clientX-first[0],e.clientY-first[1])>5)return;
   const rect=canvas.getBoundingClientRect();pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);ray.setFromCamera(pointer,eye());
   const meshes=[...model.buckets.floor.children,...(state.furn?model.buckets.furniture.children:[])];
   const hit=ray.intersectObjects(meshes,true)[0];if(!hit)return;let obj=hit.object;while(obj&&!obj.userData.roomId)obj=obj.parent;if(obj)selectRoom(obj.userData.roomId);
 });
 const keys=new Set(),keySet=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
 window.addEventListener('keydown',e=>{
   if(state.mode!=='walk'||document.querySelector('dialog[open]')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
   if(e.code==='Escape'){preset('interior');return}if(keySet.includes(e.code)){e.preventDefault();keys.add(e.code)}
 });
 window.addEventListener('keyup',e=>{if(keys.delete(e.code))save()});window.addEventListener('blur',()=>{keys.clear();drag=null;releaseStick()});
 for(const b of all('[data-move]')){b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.move)};b.onpointerup=b.onpointercancel=()=>{keys.delete(b.dataset.move);save()}}
 function releaseStick(){
   stick.pointer=null;stick.x=stick.y=0;
   $('walkStick').firstElementChild.style.transform='';
 }
 function steerStick(e){
   if(e.pointerId!==stick.pointer)return;
   const box=$('walkStick').getBoundingClientRect(),radius=(box.width-40)/2;
   const dx=(e.clientX-box.left-box.width/2)/radius,dy=(e.clientY-box.top-box.height/2)/radius;
   const length=Math.hypot(dx,dy),limit=Math.max(1,length);
   const speed=Math.max(0,(Math.min(1,length)-.13)/.87);
   stick.x=length?dx/length*speed:0;stick.y=length?-dy/length*speed:0;
   $('walkStick').firstElementChild.style.transform='translate('+dx/limit*radius+'px,'+dy/limit*radius+'px)';
 }
 const pad=$('walkStick');
 pad.onpointerdown=e=>{
   if(stick.pointer!==null)return;
   e.preventDefault();stick.pointer=e.pointerId;pad.setPointerCapture(e.pointerId);steerStick(e);
 };
 pad.onpointermove=steerStick;
 pad.onlostpointercapture=pad.onpointercancel=pad.onpointerup=e=>{
   if(stick.pointer===e.pointerId){releaseStick();save()}
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();drag=null;releaseStick()}});
 function move(dt){
   const forward=stick.y+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),side=stick.x+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
   if(!forward&&!side)return;
   const v=walkCam.position,speed=dt*1.9/Math.max(1,Math.hypot(forward,side)),x=v.x+(Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed,z=v.z+(-Math.cos(yaw)*forward+Math.sin(yaw)*side)*speed;
   if(canMove(x,v.z))v.x=x;if(canMove(v.x,z))v.z=z;redraw();
 }
 function download(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2500)}
 async function makeGLB(){
   const original=state.wall;cutWalls(2.91);model.root.updateMatrixWorld(true);
   const exported=model.root.clone(true);cutWalls(original);redraw(true);
   exported.traverse(o=>{
     o.visible=true;
     if(o.isSpotLight)o.target=o.getObjectByName('Downlight beam direction');
   });
   const buffer=await new GLTFExporter().parseAsync(exported,{binary:true,onlyVisible:false,maxTextureSize:512});
   return new Blob([buffer],{type:'model/gltf-binary'});
 }
 $('saveGlb').onclick=async()=>{const b=$('saveGlb');b.disabled=true;b.querySelector('strong').textContent='Preparing model…';try{download(await makeGLB(),'Mararaba-Apartment.glb');message('Editable 3D model exported.')}catch(e){message('Export failed. '+e.message)}finally{b.disabled=false;b.querySelector('strong').textContent='3D model'}};
 $('saveSettings').onclick=()=>download(new Blob([JSON.stringify(settings(),null,2)],{type:'application/json'}),'Mararaba-settings.json');
 function restore(s){
   if(s?.schema!=='mararaba-viewer/1'||!rooms.some(r=>r.id===s.room)||!['interior','exterior','plan'].includes(s.view)||!['walk','orbit'].includes(s.mode)||!Number.isFinite(s.wall)||!s.finishes)throw Error('Choose a Mararaba viewer settings file.');
   for(const r of rooms)if(!Object.hasOwn(finishes,s.finishes[r.id]))throw Error('Unknown floor finish.');
   for(const flag of ['roof','furn','labels'])if(typeof s[flag]!=='boolean')throw Error('Invalid visibility settings.');
   const good=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1000);
   for(const m of movable)if(s.edits?.[m.id]&&!good(s.edits[m.id],3))throw Error('Invalid furniture location.');
   state.room=s.room;state.view=s.view==='exterior'?'interior':s.view;state.mode=s.mode;state.wall=T.MathUtils.clamp(s.wall,.35,2.9);for(const flag of ['roof','furn','labels'])state[flag]=s[flag];
   if(s.view==='exterior'&&s.mode==='orbit'){state.roof=false;state.wall=1.05}
   state.finishes=Object.fromEntries(rooms.map(r=>[r.id,s.finishes[r.id]]));tintFinishes();
   for(const m of movable){const v=s.edits?.[m.id]||[0,0,0];m.o.position.copy(m.base);m.o.position.x+=v[0];m.o.position.z+=v[1];m.o.rotation.y=m.angle+v[2]}
   layoutCamera();if(state.mode==='walk')getWalk();const c=s.camera;
   if((s.view!=='exterior'||s.mode==='walk')&&c&&good(c.position,3)&&good(c.target,3)&&Number.isFinite(c.zoom)){
     if(state.mode==='walk'){if(Number.isFinite(c.fov)){walkCam.fov=T.MathUtils.clamp(c.fov,38,90);walkCam.updateProjectionMatrix()}if(canMove(c.position[0],c.position[2]))walkCam.position.fromArray(c.position);if(Number.isFinite(c.yaw)&&Number.isFinite(c.pitch)){yaw=c.yaw;pitch=T.MathUtils.clamp(c.pitch,-1.25,1.25);look()}}
     else{ortho.position.fromArray(c.position);orbit.target.fromArray(c.target);ortho.zoom=T.MathUtils.clamp(c.zoom,.45,6);ortho.updateProjectionMatrix();orbit.update()}
   }
   state.realLight=s.realLight===true;$('realLight').checked=state.realLight;
   progressive.enable(state.realLight);
   selectRoom(state.room,false,false);refresh();updateFloorShading()
 }
 $('loadSettings').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;restore(JSON.parse(await f.text()));$('exportDialog').close();message('Viewer settings restored.');save()}catch(err){message(err.message)}e.target.value=''};
 resize();selectRoom('living',false);try{const saved=localStorage.getItem('mararaba-a03-v1');if(saved)restore(JSON.parse(saved))}catch{}
 let lastW=stage.clientWidth,lastH=stage.clientHeight;
 new ResizeObserver(()=>{if(lastW!==stage.clientWidth||lastH!==stage.clientHeight){lastW=stage.clientWidth;lastH=stage.clientHeight;resize()}}).observe(stage);
 $('walkStudy').disabled=false;
 $('walkStudy').onclick=()=>{
   const id=$('studySelect').value;
   $('galleryDialog').close();
   selectRoom(id,false,false);$('walk').click()
 };
 if(location.hash==='#walkthrough/living'){selectRoom('living',false,false);$('walk').click()}
 let prev=performance.now();
 renderer.setAnimationLoop(now=>{
   const dt=Math.min(.05,(now-prev)/1000);prev=now;
   if(state.mode==='walk'&&(keys.size||stick.x||stick.y)&&!document.querySelector('dialog[open]'))move(dt);
   dressingReflection.visible=state.mode==='walk'&&state.furn;
   if(dirty&&state.mode==='walk'){
     const x=walkCam.position.x,z=walkCam.position.z;
     const space=rooms.find(r=>x>=mx(r.poly[0][0])&&x<=mx(r.poly[2][0])&&z>=mz(r.poly[0][1])&&z<=mz(r.poly[2][1]));
     if(space&&scene.environment!==probes[space.id]){
       scene.environment=probes[space.id];progressive.invalidate(true);
     }
   }
   if(progressive.draw(now,dirty)){if(dirty)updateTags();dirty=false;return}
   if(!dirty)return;dirty=false;updateTags();$('needle').setAttribute('transform','rotate('+(-orbit.getAzimuthalAngle()*180/Math.PI)+' 22 22)');
   renderer.render(scene,eye());
 });
}
