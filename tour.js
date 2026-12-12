import * as T from 'three';
import living from './visuals/living-tour.jpg';
import bed1 from './visuals/bedroom-tour.jpg';
import bed2 from './visuals/bed2-tour.jpg';
import bath1 from './visuals/shower-tour.jpg';
import bath2 from './visuals/bath2-tour.jpg';
import kitchen from './visuals/kitchen-tour.jpg';
import store from './visuals/store-tour.jpg';
import wc from './visuals/wc-tour.jpg';
import lobby1 from './visuals/lobby1-tour.jpg';
import lobby2 from './visuals/lobby2-tour.jpg';
import balcony from './visuals/balcony-tour.jpg';

const images = {living,bed1,bed2,bath1,bath2,kitchen,store,wc,lobby1,lobby2,balcony};
// Destinations follow the openings in the A03 shell. Bearings refer to each panorama.
const exits = {
  living: {balcony:120,lobby1:166,lobby2:-123}, balcony:{living:-99},
  lobby1:{living:70,kitchen:147,wc:-45}, kitchen:{lobby1:-97,store:-154}, store:{kitchen:-128},
  lobby2:{living:-130,bed1:130,bed2:0}, bed1:{lobby2:-152,bath1:157}, bath1:{bed1:-119},
  bed2:{lobby2:-141,bath2:154}, bath2:{bed2:130}, wc:{lobby1:-98}
};
const rad = Math.PI/180;
const clamp = (n,lo,hi)=>Math.max(lo,Math.min(hi,n));

export function createTour(root, names, go) {
  const stage=root.querySelector('.tour-stage'), canvas=root.querySelector('canvas');
  const pins=root.querySelector('.tour-pins'), routes=root.querySelector('.tour-routes');
  const status=root.querySelector('.tour-status');
  let yaw=0,pitch=0,fov=70,room=null,version=0,frame=0,drag=null;
  let renderer,scene,camera,uniforms,texture,photo,flat=false;
  let fallback,sourcePixels,output;
  function initRenderer() {
    try {
      renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
      uniforms={panorama:{value:null},heading:{value:0},tilt:{value:0},scale:{value:new T.Vector2()}};
      const material=new T.ShaderMaterial({uniforms,
        vertexShader:'varying vec2 pane; void main(){pane=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`
        varying vec2 pane;
        uniform sampler2D panorama;
        uniform float heading,tilt;
        uniform vec2 scale;
        void main(){
          vec2 p=pane*scale;
          float y=p.y*cos(tilt)+sin(tilt), forward=cos(tilt)-p.y*sin(tilt);
          float a=atan(p.x,forward)+heading;
          float b=atan(y,length(vec2(p.x,forward)));
          gl_FragColor=texture2D(panorama,vec2(fract(.5+a/6.28318530718),.5+b/3.14159265359));
        }`});
      camera=new T.Camera();scene=new T.Scene();scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
    } catch {
      flat=true;canvas.hidden=true;
      const replacement=document.createElement('canvas');
      replacement.setAttribute('aria-hidden','true');stage.prepend(replacement);
      fallback=replacement.getContext('2d');
    }
  }
  function paint() {
    frame=0;
    if (!room||root.hidden||!photo) return;
    const w=stage.clientWidth,h=stage.clientHeight;
    if (!w||!h) return;
    const a=yaw*rad, b=pitch*rad, tangent=Math.tan(fov*rad/2);
    if (flat) {
      if(!fallback||!sourcePixels)return;
      const width=Math.min(w,580),height=Math.max(1,Math.round(h*width/w));
      if(!output||output.width!==width||output.height!==height){
        fallback.canvas.width=width;fallback.canvas.height=height;
        output=fallback.createImageData(width,height);
      }
      const src=new Uint32Array(sourcePixels.data.buffer),dst=new Uint32Array(output.data.buffer);
      const sw=sourcePixels.width,sh=sourcePixels.height,cos=Math.cos(b),sin=Math.sin(b);
      for(let row=0;row<height;row++){
        const py=(1-2*(row+.5)/height)*tangent,up=py*cos+sin,forward=cos-py*sin;
        for(let col=0;col<width;col++){
          const px=(2*(col+.5)/width-1)*tangent*w/h;
          const u=.5+(Math.atan2(px,forward)+a)/(2*Math.PI);
          const v=.5-Math.atan2(up,Math.sqrt(px*px+forward*forward))/Math.PI;
          dst[row*width+col]=src[Math.min(sh-1,Math.floor(v*sh))*sw+Math.floor((u-Math.floor(u))*sw)];
        }
      }
      fallback.putImageData(output,0,0);
    } else {
      const size=renderer.getSize(new T.Vector2());
      if(size.x!==w||size.y!==h)renderer.setSize(w,h,false);
      uniforms.heading.value=a; uniforms.tilt.value=b;
      uniforms.scale.value.set(tangent*w/h,tangent); renderer.render(scene,camera);
    }
    for (const pin of pins.children) {
      const delta=(Number(pin.dataset.bearing)-yaw)*rad;
      const forward=Math.cos(delta), depth=forward*Math.cos(b);
      const x=w/2+h*Math.sin(delta)/(2*tangent*depth);
      const y=h/2+h*forward*Math.sin(b)/(2*tangent*depth);
      pin.hidden=depth<.01||x<35||x>w-35||y<16||y>h-18;
      if(!pin.hidden){pin.style.left=x+'px';pin.style.top=y+'px';}
    }
  }
  function redraw(){if(!frame)frame=requestAnimationFrame(paint)}
  function move(dx,dy){yaw=(yaw+dx+540)%360-180;pitch=clamp(pitch+dy,-75,75);redraw()}
  function zoom(by){fov=clamp(fov+by,42,88);redraw()}
  function stop(){
    version++;room=null;photo=null;sourcePixels=null;drag=null;
    if(texture){texture.dispose();texture=null}
    if(frame){cancelAnimationFrame(frame);frame=0}
    stage.style.backgroundImage='';stage.classList.remove('ready');
  }
  function load(id,from) {
    stop();const request=version;room=id;
    if(!renderer&&!flat)initRenderer();
    yaw=from&&Object.hasOwn(exits[id],from)?(exits[id][from]+360)%360-180:0;
    pitch=0;fov=70;status.textContent='Opening panorama…';status.hidden=false;
    routes.replaceChildren();pins.replaceChildren();
    for(const [next,bearing] of Object.entries(exits[id])){
      const button=document.createElement('button');button.type='button';button.textContent=names[next];
      button.setAttribute('aria-label','Enter '+names[next]);button.onclick=()=>go(next,id);routes.append(button);
      const pin=button.cloneNode(true);pin.className='tour-pin';pin.dataset.bearing=bearing;pin.hidden=true;
      pin.onclick=()=>go(next,id);pins.append(pin);
    }
    stage.setAttribute('aria-label',names[id]+' panorama. Use arrow keys to look around.');
    const img=new Image();
    img.onload=()=>{
      if(version!==request)return;
      photo=img;
      if(flat){
        const src=document.createElement('canvas');src.width=img.width;src.height=img.height;
        const ctx=src.getContext('2d');ctx.drawImage(img,0,0);sourcePixels=ctx.getImageData(0,0,img.width,img.height);
      }
      else{texture=new T.Texture(img);texture.wrapS=T.RepeatWrapping;texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;uniforms.panorama.value=texture;}
      paint();status.hidden=true;stage.classList.add('ready');
    };
    img.onerror=()=>{if(version===request)status.textContent='Panorama unavailable. Choose Wide view or another room.'};
    img.src=images[id];
  }
  new ResizeObserver(redraw).observe(stage);
  stage.onpointerdown=e=>{
    if(e.target.closest('button')||e.button!==0||!e.isPrimary)return;
    stage.focus({preventScroll:true});drag=[e.clientX,e.clientY];stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove=e=>{if(drag){move((drag[0]-e.clientX)*fov/stage.clientHeight,(e.clientY-drag[1])*fov/stage.clientHeight);drag=[e.clientX,e.clientY]}};
  stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=()=>{drag=null};
  stage.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.sign(e.deltaY)*3)},{passive:false});
  stage.onkeydown=e=>{
    if(e.target!==stage)return;
    const steps={ArrowLeft:[-9,0],ArrowRight:[9,0],ArrowUp:[0,9],ArrowDown:[0,-9]};
    if(steps[e.key]){e.preventDefault();move(...steps[e.key])}
    if(e.key==='+'||e.key==='=')zoom(-5);
    if(e.key==='-')zoom(5);
  };
  root.querySelector('[data-zoom="in"]').onclick=()=>zoom(-8);
  root.querySelector('[data-zoom="out"]').onclick=()=>zoom(8);
  return {load,stop};
}
