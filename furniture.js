import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Movable interior fittings for the Mararaba A03 concept. Y is up, units are metres. */
export function furnish({ group, mat }) {
  const geometry = new Map();
  const material = key => typeof key === 'string' ? mat(key) : key;
  const ink = new THREE.MeshStandardMaterial({ color: 0x1c2626, roughness: 0.29, metalness: 0.17 });
  const ochre = new THREE.MeshStandardMaterial({ color: 0xba8950, roughness: 0.89 });
  const oatmeal = new THREE.MeshStandardMaterial({ color: 0xd5b894, roughness: 0.97 });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xece0cc, roughness: 0.91 });
  const jade = new THREE.MeshStandardMaterial({ color: 0x617a56, roughness: 0.81 });
  const olive = new THREE.MeshStandardMaterial({ color: 0x849367, roughness: 0.84 });
  const water = new THREE.MeshStandardMaterial({ color: 0x485153, roughness: 0.25, metalness: 0.55 });
  const chestnut = new THREE.MeshStandardMaterial({ color: 0x895e42, roughness: 0.77 });

  function cached(key, create) {
    if (!geometry.has(key)) geometry.set(key, create());
    return geometry.get(key);
  }
  function place(parent, name, geo, finish, x, y, z) {
    const mesh = new THREE.Mesh(geo, material(finish));
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function assembly(parent, name, x = 0, y = 0, z = 0, yaw = 0) {
    const root = new THREE.Group();
    root.name = name;
    root.position.set(x, y, z);
    root.rotation.y = yaw;
    parent.add(root);
    return root;
  }
  function box(parent, name, x, y, z, w, h, d, finish, radius = 0) {
    const r = Math.min(radius, w * 0.48, h * 0.48, d * 0.48);
    const key = r ? ['soft', w,h,d,r].join('/') : 'cube';
    const geo = cached(key, () => r ? new RoundedBoxGeometry(w,h,d,2,r) : new THREE.BoxGeometry(1,1,1));
    const mesh = place(parent,name,geo,finish,x,y,z);
    if (!r) mesh.scale.set(w,h,d);
    return mesh;
  }
  function cushion(parent,name,x,y,z,w,h,d,finish){
    const geo=cached('plump cushion',()=>{
      const shape=new THREE.SphereGeometry(1,40,24),pos=shape.attributes.position;
      const round=v=>Math.sign(v)*Math.pow(Math.abs(v)<1e-6?0:Math.abs(v),.47);
      for(let i=0;i<pos.count;i++){
        const u=round(pos.getX(i)),v=round(pos.getY(i)),n=round(pos.getZ(i));
        const tuck=.035*Math.exp(-Math.pow((Math.abs(u)-.82)/.12,2))*Math.cos(v*11);
        pos.setXYZ(i,u*.5,v*.5,n*(1-tuck)*.5);
      }
      shape.computeVertexNormals();return shape;
    });
    const piece=place(parent,name,geo,finish,x,y,z);piece.scale.set(w,h,d);return piece;
  }
  function pipedSeat(parent,name,x,z,w,d){
    box(parent,name,x,.458,z,w,.196,d,'linen',.081);
    const w2=w/2-.014,d2=d/2-.014,r=.073,points=[];
    for(const [cx,cz,start] of [[w2-r,d2-r,0],[-w2+r,d2-r,90],[-w2+r,-d2+r,180],[w2-r,-d2+r,270]]){
      for(let i=0;i<=6;i++){
        const a=(start+90*i/6)*Math.PI/180;
        points.push(new THREE.Vector3(cx+r*Math.cos(a),0,cz+r*Math.sin(a)));
      }
    }
    const curve=new THREE.CurvePath();
    points.forEach((v,i)=>curve.add(new THREE.LineCurve3(v,points[(i+1)%points.length])));
    const welt=cached('Seat welt '+w+'/'+d,()=>new THREE.TubeGeometry(curve,180,.004,5,true));
    place(parent,'Tailored cushion piping',welt,'linen',x,.508,z);
  }
  function drapedDuvet(parent){
    const cloth=new THREE.PlaneGeometry(1.72,1.56,48,36);
    const pos=cloth.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=-pos.getY(i);
      const side=Math.max(0,(Math.abs(x)-.725)/.135),foot=Math.max(0,(z-.68)/.10);
      const ripple=.011*Math.sin(x*24+z*4)+.006*Math.cos(x*13-z*17);
      const drop=.19*side*side+.09*foot*foot;
      pos.setXYZ(i,x-Math.sign(x)*.060*side*side,.629+ripple-drop,z-.04*foot*foot);
    }
    cloth.computeVertexNormals();const fabric=ivory.clone();fabric.side=THREE.DoubleSide;
    place(parent,'Linen duvet',cloth,fabric,0,0,.252);
  }
  function tapered(parent, name, x, y, z, top, bottom, h, finish, sides = 20) {
    const key = ['cone', top, bottom, h, sides].join('/');
    return place(parent,name,cached(key, () => new THREE.CylinderGeometry(top,bottom,h,sides)),finish,x,y,z);
  }
  function ellipsoid(parent, name, x, y, z, rx, ry, rz, finish) {
    const mesh = place(parent,name,cached('sphere',() => new THREE.SphereGeometry(1,16,10)),finish,x,y,z);
    mesh.scale.set(rx,ry,rz);
    return mesh;
  }
  function stem(parent, name, start, end, radius, finish) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const span = b.clone().sub(a);
    const mid = a.clone().lerp(b,0.5);
    const mesh = tapered(parent,name,mid.x,mid.y,mid.z,radius,radius,span.length(),finish,8);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),span.normalize());
    return mesh;
  }
  function plant(parent, x, y, z, size, pot = 'ceramic') {
    const herb = assembly(parent,'Leafy planter',x,y,z);
    herb.scale.setScalar(size);
    tapered(herb,'Thrown planter',0,0.154,0,0.161,0.114,0.30,pot);
    tapered(herb,'Planter rim',0,0.296,0,0.166,0.163,0.039,pot);
    tapered(herb,'Soil',0,0.314,0,0.147,0.147,0.014,'soil');
    for (let k = 0; k < 10; k++) {
      const theta = k * 2.39996 + 0.5;
      const reach = 0.11 + 0.055 * (k % 3);
      const xx = Math.cos(theta)*reach, zz = Math.sin(theta)*reach;
      const tip = 0.46 + 0.071*(k%5);
      stem(herb,'Leaf stem',[0,0.32,0],[xx,tip,zz],0.0065,jade);
      const leaf = ellipsoid(herb,'Broad leaf',xx,tip,zz,0.052,0.142,0.014,k%2 ? olive : jade);
      leaf.rotation.order='YXZ'; leaf.rotation.y=Math.PI*0.5-theta;
      leaf.rotation.x=0.25+0.12*(k%4);
    }
  }
  function screenArt(parent,x,y,z,angle,scale = 1) {
    const art=assembly(parent,'Framed abstract print',x,y,z,angle); art.scale.setScalar(scale);
    box(art,'Oak frame',0,0,0,0.57,0.71,0.034,'oak',0.009);
    box(art,'Paper',0,0,0.020,0.535,0.674,0.008,ivory);
    box(art,'Ink field',-0.104,-0.07,0.026,0.16,0.32,0.005,'clay');
    const circle = tapered(art,'Ochre disc',0.045,0.101,0.031,0.11,0.11,0.007,ochre,32);
    circle.rotation.x=Math.PI/2;
    box(art,'Sage band',0.09,-0.162,0.036,0.212,0.076,0.006,'sage');
  }
  function rug(parent, x,z,w,d,finish, trim) {
    const rugRoot = assembly(parent,'Bound textile rug',x,0,z);
    box(rugRoot,'Woven field',0,0.011,0,w,0.02,d,finish,0.009);
    for (const s of [-1,1]) {
      for (const offset of [0.082,0.123]) {
        box(rugRoot,'Inset edge stripe',0,0.0215,s*(d/2-offset),w-0.12,0.0025,0.012,trim);
      }
    }
  }
  function lamp(parent, x, surface, z) {
    const lamp=assembly(parent,'Bedside lamp',x,surface,z);
    tapered(lamp,'Brass foot',0,0.022,0,0.089,0.095,0.044,'brass');
    ellipsoid(lamp,'Stoneware body',0,0.145,0,0.080,0.136,0.080,'ceramic');
    tapered(lamp,'Linen shade',0,0.328,0,0.107,0.151,0.178,ivory);
  }
  function bed(id,name,x,z,yaw,accent) {
    const room = group(id,name);
    const root = assembly(room,'Upholstered bed',x,0,z,yaw);
    rug(root,0,0.32,2.12,2.65,oatmeal,'cream');
    box(root,'Recessed timber foot',0,0.135,0.03,1.4,0.23,1.80,'walnut',0.04);
    box(root,'Upholstered frame',0,0.285,0,1.62,0.235,2.00,'oak',0.067);
    box(root,'Padded headboard',0,0.677,-0.985,1.67,1.08,0.119,accent,0.055);
    for (let i=-2;i<=2;i++) box(root,'Headboard seam',i*0.276,0.748,-0.922,0.008,0.77,0.007,accent);
    box(root,'Mattress and fitted sheet',0,0.453,0.022,1.539,0.22,1.923,'white',0.078);
    drapedDuvet(root);
    box(root,'Turned linen edge',0,0.621,-0.347,1.558,0.064,0.297,'linen',0.03);
    box(root,'Folded bed throw',0,0.629,0.74,1.568,0.052,0.412,accent,0.024);
    for (let i=0;i<3;i++) box(root,'Throw pinstripe',0,0.656,0.81+i*0.030,1.513,0.003,0.011,ivory);
    for(const sign of [-1,1]){
      const sleeping = cushion(root,'Sleeping pillow',sign*0.382,0.643,-0.67,0.68,0.175,0.392,'white');
      sleeping.rotation.x=0.10;
      const pillow = cushion(root,'Linen sham',sign*0.334,0.713,-0.498,0.484,0.19,0.25,accent);
      pillow.rotation.x=0.37;
      const night=assembly(root,'Oak nightstand',sign*1.073,0,-0.757);
      box(night,'Set-back plinth',0,0.081,0,0.31,0.15,0.34,'walnut');
      box(night,'Single drawer',0,0.332,0,0.401,0.36,0.419,'oak',0.015);
      box(night,'Drawer face',0,0.37,0.214,0.374,0.243,0.014,'oak');
      box(night,'Recessed pull',0,0.424,0.225,0.097,0.013,0.014,'brass',0.005);
      lamp(night,0,0.512,-0.016);
    }
    return room;
  }
  function wardrobe(parent,x,z,yaw,w) {
    const unit = assembly(parent,'Wardrobe',x,0,z,yaw);
    const count=Math.ceil(w/0.70);
    box(unit,'Wardrobe carcass',0,1.068,0,w,2.135,0.55,'walnut',0.012);
    for (let i=0; i<count; i++) {
      const xc = -w/2+(i+0.5)*w/count;
      box(unit,'Flat oak door',xc,1.096,0.279,w/count-0.016,2.04,0.024,'oak',0.006);
      box(unit,'Bronze handle',xc+((i%2===0)?1:-1)*(w/count/2-0.065),1.033,0.309,0.014,0.237,0.025,'brass',0.006);
    }
  }

  const west=bed('bed1','Primary bedroom furniture',3.455,1.75,-Math.PI/2,'clay');
  wardrobe(west,0.399,3.485,Math.PI/2,1.32);
  const dressing=assembly(west,'Seated dressing table',0.122,0,0.85,Math.PI/2);
  box(dressing,'Rounded oak tabletop',0,.755,.25,1.14,.045,.47,'oak',.020);
  box(dressing,'Shallow drawer',0,.692,.25,1.016,.080,.405,'walnut',.012);
  box(dressing,'Oak drawer face',0,.695,.457,1.012,.075,.019,'oak',.008);
  box(dressing,'Brass drawer pull',0,.697,.477,.15,.012,.021,'brass',.005);
  for(const x of [-.522,.522])for(const z of [.060,.438]){
    tapered(dressing,'Tapered oak leg',x,.371,z,.032,.021,.742,'oak');
  }

  const mirror=assembly(dressing,'Oval dressing mirror',0,1.34,.025);
  const backing=tapered(mirror,'Brass oval backing',0,0,0,1,1,.025,'brass',64);
  backing.rotation.x=Math.PI/2;
  backing.scale.set(.34,1,.44);
  const silver=new THREE.MeshStandardMaterial({color:0xd5dddd,metalness:.91,roughness:.07});
  silver.name='Polished mirror glass';
  const glass=place(mirror,'Dressing mirror glass',new THREE.CircleGeometry(1,64),silver,0,0,.015);
  glass.scale.set(.33,.43,1);
  const stool=assembly(dressing,'Upholstered dressing stool',0,0,.635);
  tapered(stool,'Linen seat',0,.423,0,.208,.202,.087,'sage',40);
  tapered(stool,'Timber seat rail',0,.366,0,.190,.183,.035,'walnut',40);
  for(const x of [-.112,.112])for(const z of [-.112,.112]){
    stem(stool,'Splayed stool leg',[x*1.22,.009,z*1.22],[x,.36,z],.019,'oak');
  }
  plant(dressing,.436,.779,.185,.43,'ceramic');
  screenArt(west,3.84,1.69,0.133,0,1.15);
  const east=bed('bed2','Second bedroom furniture',8.44,1.176,0,'sage');
  wardrobe(east,8.947,3.90,Math.PI,2.63);
  screenArt(east,10.25,1.72,2.97,-Math.PI/2,1.03);

  const living=group('living','Living room furniture');
  // The long seat faces the bedroom partition. Its chaise follows the exterior wall.
  const sofa=assembly(living,'L-shaped sectional',8.24,0,7.59,Math.PI);
  box(sofa,'Recessed timber plinth',0,0.121,0,2.64,0.17,0.72,'walnut',0.046);
  box(sofa,'Upholstered base',0,0.271,0.04,2.82,0.24,0.84,oatmeal,0.064);
  box(sofa,'Upholstered back',0,0.615,-0.332,2.79,0.72,0.206,'linen',0.094);
  box(sofa,'Chaise plinth',-0.875,0.121,0.73,0.88,0.17,1.08,'walnut',0.04);
  box(sofa,'Chaise extension',-0.875,0.271,0.80,1.07,0.24,1.18,oatmeal,0.069);
  pipedSeat(sofa,'Continuous chaise cushion',-.875,.56,.88,1.62);
  for(const x of [0,0.875])pipedSeat(sofa,'Seat cushion',x,.098,.854,.689);
  for(const x of [-0.875,0,0.875]){
    const back=cushion(sofa,'Loose back cushion',x,0.746,-0.160,0.847,0.465,0.255,'linen');
    back.rotation.x=-0.12;
  }
  box(sofa,'Outer chaise arm',-1.338,0.535,0.38,0.157,0.49,1.48,'linen',0.075);
  box(sofa,'Low sofa arm',1.338,0.535,0.016,0.157,0.49,0.84,'linen',0.075);
  for(const side of [-1,1]){
    const pillow=cushion(sofa,'Accent cushion',side*1.067,0.715,0.06,0.43,0.43,0.19,side===1?'clay':'sage');
    pillow.rotation.set(-0.23,side*.1,side*.14);
  }

  const throwPositions=[],throwUV=[],throwIndex=[];
  // Fold a woven throw over the short arm, with the hem hanging toward the floor.
  const folds=[[.88,.558],[1.05,.56],[1.19,.60],[1.26,.77],[1.32,.823],[1.38,.814],[1.45,.717],[1.46,.58],[1.47,.43],[1.48,.27],[1.49,.17]];
  for(let row=0;row<folds.length;row++)for(let col=0;col<=20;col++){
    const [x,y]=folds[row], t=col/20, wave=Math.sin(t*Math.PI*9+.23*row);
    throwPositions.push(x+.016*wave,y+.014*wave,-.17+t*.52+.009*Math.sin(row*.64));
    throwUV.push(t,row/(folds.length-1));
    if(row&&col){const i=row*21+col;throwIndex.push(i-22,i-21,i,i-22,i,i-1)}
  }
  const drape=new THREE.BufferGeometry();drape.setAttribute('position',new THREE.Float32BufferAttribute(throwPositions,3));drape.setAttribute('uv',new THREE.Float32BufferAttribute(throwUV,2));drape.setIndex(throwIndex);drape.computeVertexNormals();
  const throwMaterial=ivory.clone();throwMaterial.side=THREE.DoubleSide;
  place(sofa,'Draped woven throw',drape,throwMaterial,0,0,0);
  // A woven wool field, stepped diamonds and a double border form one editable rug.
  const wool=new THREE.MeshStandardMaterial({color:0xe2d1ae,roughness:1});
  const rugWidth=3.36, rugDepth=2.44;
  const carpet=assembly(living,'Woven area rug',8.22,0,6.62);
  box(carpet,'Wool field',0,.017,0,rugWidth,.028,rugDepth,wool,.011);
  for(const [inset,band,finish] of [[.08,.030,'clay'],[.15,.017,'walnut']]){
    for(const side of [-1,1]){
      box(carpet,'Woven end border',0,.032,side*(rugDepth/2-inset),rugWidth-inset*2,.002,band,finish);
      box(carpet,'Woven side border',side*(rugWidth/2-inset),.032,0,band,.002,rugDepth-inset*2,finish);
    }
  }
  const motif=new THREE.MeshStandardMaterial({color:0xa59772,roughness:1});
  for(const x of [-1.07,-.535,0,.535,1.07]){
    for(const z of [-.73,0,.73]){
      for(const [j,width] of [[-2,.061],[-1,.127],[0,.201],[1,.127],[2,.061]]){
        box(carpet,'Stepped diamond weave',x,.032,z+j*.028,width,.002,.029,motif);
      }
    }
  }
  const coffee=assembly(living,'Pair of low tables',7.78,0,6.30,Math.PI/2);
  for(const [i,xx,zz,r,height] of [[0,-0.04,0.14,0.37,0.343],[1,0.055,-0.37,0.238,0.411]]) {
    tapered(coffee,'Turned pedestal '+(i+1),xx,height/2,zz,r*0.38,r*0.52,height,'walnut');
    tapered(coffee,'Stone tabletop '+(i+1),xx,height+0.019,zz,r,r*0.992,0.038,i?'oak':'stone',40);
  }
  box(coffee,'Clothbound book',-0.067,0.406,0.103,0.23,0.039,0.153,'clay',0.007).rotation.y=0.14;
  tapered(coffee,'Glazed cup',0.057,0.429,0.236,0.043,0.033,0.071,'ceramic');
  const media=assembly(living,'Media wall · second bedroom partition',8.24,0,4.61,0);
  // A shallow slatted oak panel backs the television on the bedroom partition.
  const tvPanel=assembly(group('living','TV wall oak cladding','walls'),'Slatted oak panel',8.24,0,4.61);
  box(tvPanel,'Timber media backing',0,1.438,-.178,2.57,2.866,.024,'walnut');
  for(let i=0;i<55;i++)box(tvPanel,'Oak media slat',(i-27)*.0466,1.438,-.155,.0395,2.864,.023,'oak');
  box(media,'Credenza body',0,0.343,0,2.19,0.383,0.34,'walnut',0.02);
  for (let i=-1; i<=1;i++) {
    box(media,'Flush oak front',i*0.711,0.348,0.178,0.699,0.348,0.025,'oak',0.005);
  }
  for (const x of [-0.87,0.87]) for(const z of [-0.10,0.10]) tapered(media,'Credenza foot',x,0.08,z,0.026,0.022,0.16,'walnut');
  box(media,'TV wall bracket',0,1.338,-0.161,.46,.21,.064,'black');
  box(media,'Wall-mounted television',0,1.338,-0.112,1.394,0.799,0.052,'black',0.019);
  box(media,'Display glass',0,1.337,-0.080,1.350,0.752,0.014,ink,0.005);
  plant(media,0.834,0.539,0.018,0.45);
  screenArt(living,10.25,1.56,6.14,-Math.PI/2,1.04);
  screenArt(living,10.25,1.56,6.81,-Math.PI/2,1.04);

  const kitchen=group('kitchen','Kitchen joinery and appliances');
  function cabinets(parent,name,x,z,yaw,w,n,wall=false) {
    const root=assembly(parent,name,x,0,z,yaw);
    const height=wall?0.60:0.75, yc=wall?1.86:0.491, depth=wall?0.32:0.547;
    if(!wall)box(root,'Recessed kickboard',0,0.061,-0.024,w-0.06,0.122,depth-0.07,'walnut');
    box(root,'Cabinet frame',0,yc,0,w,height,depth,'oak',0.008);
    for (let i=0;i<n;i++) {
      const xc=-w/2+(i+0.5)*w/n;
      box(root,'Cabinet front',xc,yc,depth/2+0.014,w/n-0.016,height-0.021,0.024,wall?'cream':'sage',0.006);
      box(root,'Pull rail',xc+(w/n)*0.24,wall?yc-height/2+0.069:yc+height/2-0.087,depth/2+0.037,0.091,0.013,0.02,'brass',0.005);
    }
    if(!wall)box(root,'Stone worktop',0,0.896,0.01,w+0.012,0.055,depth+0.053,'stone',0.013);
    return root;
  }
  cabinets(kitchen,'Hob run',1.775,6.54,0,3.25,6);
  cabinets(kitchen,'Sink run',0.433,7.60,Math.PI/2,1.43,3);
  cabinets(kitchen,'Wall cabinets',1.03,6.43,0,1.68,3,true);
  cabinets(kitchen,'Wall cabinet',3.013,6.43,0,0.777,1,true);
  const hob=assembly(kitchen,'Four-zone hob',2.241,0.928,6.59);
  box(hob,'Ceramic hob',0,0.007,0,0.649,0.018,0.418,ink,0.008);
  for (const dx of [-0.158,0.158]) for(const dz of [-0.103,0.103]) {
    tapered(hob,'Burner trim',dx,0.018,dz,0.074,0.074,0.007,'metal',24);
    tapered(hob,'Burner plate',dx,0.025,dz,0.062,0.059,0.007,'black',24);
  }
  box(kitchen,'Extractor canopy',2.241,1.798,6.455,0.71,0.104,0.428,'metal',0.014);
  box(kitchen,'Extractor chimney',2.241,2.107,6.395,0.247,0.539,0.213,'metal');
  const sink=assembly(kitchen,'Stainless sink',0.423,0.929,7.561,Math.PI/2);
  box(sink,'Sink surround',0,0,0,0.759,0.015,0.438,'metal',0.006);
  box(sink,'Bowl inset',0.112,0.009,0,0.432,0.008,0.362,water,0.003);
  tapered(sink,'Drain grate',0.112,0.015,0,0.039,0.039,0.005,'metal');
  for(let i=0;i<5;i++)box(sink,'Drainer flute',-0.132-i*0.043,0.012,0,0.012,0.009,0.30,'metal',0.004);
  stem(sink,'Mixer riser',[0.055,0.01,-0.199],[0.055,0.301,-0.199],0.017,'black');
  stem(sink,'Mixer spout',[0.055,0.301,-0.199],[0.055,0.301,-0.02],0.017,'black');
  stem(sink,'Mixer outlet',[0.055,0.301,-0.02],[0.055,0.243,-0.02],0.017,'black');
  const boards=assembly(kitchen,'Chopping boards and jar',1.36,0.928,6.42);
  const board=box(boards,'Oak chopping board',0,0.158,0,0.241,0.316,0.039,'oak',0.017);board.rotation.z=0.10;
  tapered(boards,'Stoneware jar',0.235,0.091,0.025,0.071,0.075,0.182,'ceramic');
  tapered(boards,'Jar lid',0.235,0.191,0.025,0.075,0.075,0.016,'oak');
  plant(kitchen,3.167,0.925,6.527,0.42,'clay');

  const store=group('store','Store shelving and freezer');
  const pantry=assembly(store,'Open pantry shelving',0.426,0,9.369,Math.PI/2);
  for(const x of [-0.373,0.373]) for(const z of [-0.156,0.156]) box(pantry,'Upright',x,0.856,z,0.033,1.71,0.036,'walnut');
  for(let i=0;i<4;i++) box(pantry,'Shelf',0,0.197+i*0.462,0,0.805,0.037,0.354,'oak',0.006);
  for(const x of [-0.21,0.025,0.25]) {
    tapered(pantry,'Pantry jar',x,0.779,0,0.073,0.073,0.172,'ceramic');
    tapered(pantry,'Jar lid',x,0.876,0,0.078,0.078,0.026,'oak');
  }
  box(pantry,'Storage basket',0,0.365,0,0.65,0.287,0.283,chestnut,0.021);
  box(store,'Chest freezer',1.977,0.423,9.435,0.81,0.83,0.569,'white',0.047);
  box(store,'Freezer lid',1.977,0.856,9.435,0.824,0.074,0.576,'cream',0.024);
  box(store,'Freezer handle',1.977,0.821,9.137,0.186,0.033,0.047,'metal',0.012);
  const balcony=group('balcony','Balcony container garden');
  plant(balcony,3.055,0,9.455,1.2,'clay');
  plant(balcony,3.495,0,9.54,0.77,'ceramic');
  plant(balcony,9.986,0,9.44,1.25,'clay');
}
