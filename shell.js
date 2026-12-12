// A03, proposed plan. Plan-space coordinates refer to the cropped working sheet.
// Scale reconciles the room area labels for visualisation only.
import * as THREE from 'three';

const X = px => (px - 47) / 115;
const Z = px => (px - 38) / 115;
const M = px => px / 115;
const WALL_HEIGHT = 2.90;
const boxGeometry = new THREE.BoxGeometry();
const roundGeometry = new THREE.CylinderGeometry(1, 1, 1, 16);
const ovalGeometry = new THREE.SphereGeometry(1, 24, 12);

export function buildShell(ctx) {
  const { mat } = ctx;
  const group = (id, label, layer = 'walls') => ctx.group(id, label, layer);
  const render = (parent, name, geometry, finish, x, y, z, w, h, d) => {
    const mesh = new THREE.Mesh(geometry, typeof finish === 'string' ? mat(finish) : finish);
    mesh.name = name;
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = finish !== 'glass';
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (p, n, f, x, y, z, w, h, d) => render(p, n, boxGeometry, f, x,y,z,w,h,d);
  const rod = (p, n, f, x,y,z,r,h) => render(p,n,roundGeometry,f,x,y,z,r,h,r);
  const oval = (p,n,f,x,y,z,rx,ry,rz) => render(p,n,ovalGeometry,f,x,y,z,rx,ry,rz);
  function local(p, n, x, y, z, angle = 0) {
    const g = new THREE.Group();
    g.name = n;
    g.position.set(x,y,z);
    g.rotation.y = angle;
    p.add(g);
    return g;
  }
  function wallPiece(p, axis, line, start, end, bottom, top, thick, finish, name) {
    if (end <= start || top <= bottom) return;
    const mid = (start + end) / 2;
    const piece = axis === 'x'
      ? box(p,name,finish,X(mid),(top+bottom)/2,Z(line),M(end-start),top-bottom,thick)
      : box(p,name,finish,X(line),(top+bottom)/2,Z(mid),thick,top-bottom,M(end-start));
    if(finish==='plaster'||finish==='stone'){
      // Map the same physical patch size across jambs, long walls and tiled returns.
      const geo=piece.geometry.clone(),uv=geo.attributes.uv,pos=geo.attributes.position,n=geo.attributes.normal;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i)*piece.scale.x+piece.position.x,y=pos.getY(i)*piece.scale.y+piece.position.y,z=pos.getZ(i)*piece.scale.z+piece.position.z;
        uv.setXY(i,(Math.abs(n.getX(i))>.5?z:x)/1.25,(Math.abs(n.getY(i))>.5?z:y)/1.25);
      }
      piece.geometry=geo;
    }
    return piece;
  }
  const opening = (a,b,low,high,kind) => ({a,b,low,high,kind});
  const door = (a,b) => opening(a,b,0,2.10,'Door');
  const windowBay = (a,b,wet=false) => opening(a,b,wet ? 1.60 : .90,wet ? 2.16 : 2.13,'Window');
  function divide(axis,line,start,end,gaps,bottom,top,thick,finish,parent,name) {
    let cursor = start;
    const piece = (a,b,lo,hi,label) =>
      wallPiece(parent,axis,line,a,b,Math.max(bottom,lo),Math.min(top,hi),thick,finish,name+' · '+label);
    gaps.forEach(({a,b,low,high,kind},i) => {
      piece(cursor,a,bottom,top,'bay '+(i+1));
      piece(a,b,bottom,low,kind+' sill');
      piece(a,b,high,top,kind+' head');
      cursor=b;
    });
    piece(cursor,end,bottom,top,'end bay');
  }
  function windowFrame(parent,axis,line,{a,b,low,high},name) {
    const mid=(a+b)/2;
    const win=local(parent,name,axis==='x' ? X(mid):X(line),low,axis==='x' ? Z(line):Z(mid),axis==='x' ? 0:Math.PI/2);
    const w=M(b-a), h=high-low, upright=.037;
    box(win,'Stone sill','stone',0,-.025,0,w+.085,.05,.31);
    box(win,'Glazing','glass',0,h/2,0,w-.05,h-.05,.016);
    [-1,1].forEach(sign=>{
      box(win,'Jamb','black',sign*(w-upright)/2,h/2,0,upright,h,.07);
      box(win,'Head / bottom rail','black',0,sign===1 ? h-.018:.018,0,w,.036,.07);
    });
    box(win,'Central mullion','black',0,h/2,0,.029,h,.055);
    box(win,'Cross rail','black',0,h*.68,0,w-.05,.023,.04);
    if (w>.9) {
      [-.25,.25].forEach(frac=>box(win,'Security grille upright','metal',frac*w,h/2,.048,.014,h-.06,.014));
    }
  }
  function wall(id,label,axis,line,start,end,gaps=[],thick=.225,external=false) {
    const p=group(id,label);
    divide(axis,line,start,end,gaps,0,WALL_HEIGHT,thick,'plaster',p,label);
    divide(axis,line,start,end,gaps,0,.085,thick+.014,'trim',p,'Skirting');
    if (external) {
      divide(axis,line,start,end,gaps,2.74,2.79,thick+.04,'cream',p,'Eaves moulding');
    }
    gaps.filter(g=>g.kind==='Window').forEach((g,i)=>windowFrame(p,axis,line,g,'Window '+(i+1)));
    return p;
  }
  // Frames remain at the opening and the leaves are shown in open review positions.
  function hinged(p,label,axis,line,a,b,pivotAtEnd,opensPositive) {
    const hinge=pivotAtEnd ? b:a, swinging=pivotAtEnd ? -1:1;
    const doorSet=local(p,label,axis==='x' ? X(hinge):X(line),0,axis==='x' ? Z(line):Z(hinge),axis==='x' ? 0:-Math.PI/2);
    const w=M(b-a);
    const face=axis==='x' ? (opensPositive ? 1:-1):(opensPositive ? -1:1);
    for (const pos of [0,swinging*w]) {
      box(doorSet,'Timber jamb','oak',pos,1.05,0,.037,2.10,.23);
    }
    box(doorSet,'Timber door head','oak',swinging*w/2,2.085,0,w,.04,.23);
    const leaf=local(doorSet,'Open leaf',swinging*.028,0,0,-face*swinging*Math.PI*.482);
    box(leaf,'Flush oak door','oak',swinging*(w-.06)/2,1.033,0,w-.06,2.052,.044);
    box(leaf,'Handle rose','brass',swinging*(w-.14),.97,face*.025,.042,.06,.018);
    box(leaf,'Lever handle','black',swinging*(w-.17),.98,face*.049,.102,.016,.018);
  }

  const shell='shell';
  wall(shell,'Rear elevation','x',38,34,1256,
    [windowBay(267,402),windowBay(653,719,true),windowBay(953,1091)],.225,true);
  wall(shell,'Left elevation','z',47,51,1185,
    [windowBay(222,359),windowBay(605,670,true),windowBay(1026,1092,true)],.225,true);
  wall(shell,'Right elevation','z',1242,51,1022,[windowBay(222,359)],.225,true);
  const facade=wall(shell,'Balcony elevation','x',1009,352,1230,
    [door(637,766),windowBay(853,989),windowBay(1048,1184)],.225,true);
  hinged(facade,'Main entry · primary leaf','x',1009,637,727,false,false);
  hinged(facade,'Main entry · secondary leaf','x',1009,727,766,true,false);
  // The meeting stiles of a double door are unsupported; remove the two central frame jambs.
  const entryLeaves=facade.children.filter(v=>v.isGroup && v.name.startsWith('Main entry'));
  entryLeaves.forEach(g=>{
    const jambs=g.children.filter(v=>v.name==='Timber jamb');
    if(jambs[1])g.remove(jambs[1]);
  });
  wall(shell,'Store front return','x',1172,60,351,[],.225,true);
  wall(shell,'Store balcony return','z',338,1009,1159,[],.225,true);

  const mid=wall(shell,'Bedroom / living spine','x',533,60,1230,[door(150,236),door(633,761)]);
  hinged(mid,'Left en suite door','x',533,150,236,true,true);
  const bedWest=wall('bed1','Bedroom 01 lobby partition','z',579,51,520,[door(421,518)]);
  hinged(bedWest,'Bedroom 01 door','z',579,421,518,true,false);
  const bedEast=wall('bed2','Bedroom 02 lobby partition','z',794,51,520,[door(233,318),door(421,518)]);
  hinged(bedEast,'Right en suite door','z',794,233,318,true,false);
  hinged(bedEast,'Bedroom 02 door','z',794,421,518,true,true);
  wall('bath2','Right en suite lobby return','x',337,592,781);
  wall('bath1','Left en suite WC partition','z',387,546,730);
  const k=wall('kitchen','Kitchen and sanitary partition','x',743,60,607,[door(503,606)]);
  hinged(k,'Kitchen door','x',743,503,606,true,true);
  wall('kitchen','Kitchen / living partition','z',619,546,996,[door(546,672)]);
  wall('store','Store threshold','x',1009,60,352,[door(221,323)]);

  // Short pocket recess and continuous transom correspond to the A03 WC detail.
  const wc=group('wc','Visitor WC · pocket partition');
  wallPiece(wc,'z',488,635,730,0,2.08,.141,'plaster','Pocket cavity wall');
  wallPiece(wc,'z',488,546,730,2.08,2.13,.141,'trim','Pocket header');
  wallPiece(wc,'z',488,546,730,2.68,WALL_HEIGHT,.141,'plaster','High-level wall');
  const blockWidth=M(184)/8;
  for(let r=0;r<3;r++)for(let c=0;c<8;c++) {
    box(wc,'Pressed glass block '+(r+1)+'-'+(c+1),'blocks',X(488),2.13+.55*(r+.5)/3,
      Z(546)+blockWidth*(c+.5),.094,.55/3-.012,blockWidth-.012);
  }
  for (let r=0;r<4;r++) {
    wallPiece(wc,'z',488,546,730,2.126+r*.55/3,2.136+r*.55/3,.094,'cream','Transom bed joint');
  }
  for (let c=0;c<9;c++) wallPiece(wc,'z',488,545.5+c*23,546.5+c*23,2.13,2.68,.094,'cream','Transom cross joint');
  const pocket=box(wc,'Pocket sliding door · recessed open','oak',X(488),1.015,Z(669),.042,2.03,M(88));
  box(wc,'Flush pocket pull','brass',pocket.position.x+.026,1.01,Z(628),.012,.108,.029);
  const chase=group('wc','1.50 m service chase');
  wallPiece(chase,'x',720,60,375,0,1.50,.165,'stone','Tiled service chase on bathroom side');
  wallPiece(chase,'x',720,400,479,0,1.50,.165,'stone','Tiled service chase behind visitor WC');
  wallPiece(chase,'x',720,60,375,1.50,1.525,.185,'cream','Chase cap · bathroom');
  wallPiece(chase,'x',720,400,479,1.50,1.525,.185,'cream','Chase cap · visitor WC');

  // Warm porcelain wall lining with fine horizontal joints on the wet-room faces.
  function lining(id,label,axis,pos,a,b,gaps=[]) {
    const p=group(id,label);
    divide(axis,pos,a,b,gaps,.015,2.40,.014,'stone',p,label);
    for(let y=.6;y<2.41;y+=.6)divide(axis,pos,a,b,gaps,y-.0025,y+.0025,.017,'cream',p,'Tile joint');
  }
  lining('bath1','Left en suite · outside wall tile','z',60.8,548,710,[windowBay(605,670,true)]);
  lining('bath1','Left en suite · shower tile','z',373.2,548,710);
  lining('bath1','Left en suite · entry wall tile','x',546.8,60,374,[door(150,236)]);
  lining('bath2','Right en suite · rear tile','x',51.8,593,781,[windowBay(653,719,true)]);
  lining('bath2','Right en suite · basin wall tile','z',592.8,52,324);
  lining('bath2','Right en suite · entry tile','z',780.2,52,324,[door(233,318)]);
  lining('bath2','Right en suite · lobby return tile','x',323.2,593,781);

  function toilet(id,label,x,z,heading) {
    const p=local(group(id,label,'furniture'),label,X(x),0,Z(z),heading);
    // Front of the pan is local +Z; backing position is the local origin.
    box(p,'Cistern','white',0,.595,.104,.365,.385,.178);
    box(p,'Flush plate','metal',0,.791,.096,.074,.008,.038);
    oval(p,'Pan pedestal','ceramic',0,.188,.315,.153,.202,.241);
    oval(p,'Glazed pan','white',0,.346,.355,.194,.112,.289);
    oval(p,'Seat inset','stone',0,.436,.372,.136,.015,.190);
    const seat=new THREE.Mesh(new THREE.TorusGeometry(1,.105,8,32),mat('white'));
    seat.name='Elliptical toilet seat';
    seat.rotation.x=Math.PI/2;
    seat.scale.set(.165,.236,.12);
    seat.position.set(0,.443,.371);
    p.add(seat);
  }
  const mirrorGlass=new THREE.MeshStandardMaterial({name:'Polished vanity mirror',color:0xe1e7e5,metalness:.97,roughness:.055});
  const warmStrip=new THREE.MeshStandardMaterial({name:'Warm concealed LED',color:0xffde9a,emissive:0xffc47e,emissiveIntensity:2.35});
  function vanity(id,label,x,z,heading,width) {
    const p=local(group(id,label,'furniture'),label,X(x),0,Z(z),heading);
    box(p,'Floating timber vanity','oak',0,.557,.171,width,.40,.335);
    box(p,'Shadowline drawer pull','walnut',0,.577,.342,width-.035,.013,.017);
    box(p,'Porcelain counter','cream',0,.777,.178,width+.024,.042,.359);
    oval(p,'Countertop basin','white',0,.84,.19,width*.376,.081,.145);
    oval(p,'Basin recess','cream',0,.895,.186,width*.296,.032,.109);
    rod(p,'Mixer body','black',.14,.873,.055,.014,.169);
    box(p,'Mixer spout','black',.14,.947,.092,.024,.021,.088);
    box(p,'Mirror frame','brass',0,1.465,.024,width,.72,.031);
    box(p,'Concealed vanity light',warmStrip,0,.35,.15,width-.035,.009,.13);
    box(p,'Mirror backlight',warmStrip,0,1.465,.011,width+.009,.728,.010);
    box(p,'Mirror',mirrorGlass,0,1.465,.044,width-.024,.695,.014);
  }
  // Showers are open-ended. A03 requests a membrane-covered upstand at each wet zone.
  function shower(id,label,x,z,heading,w,d,screenAcrossFront=false) {
    const p=local(group(id,label,'furniture'),label,X(x),0,Z(z),heading);
    box(p,'Shower base','stone',0,.024,d/2,w,.048,d);
    box(p,'Shower upstand · waterproofing assumed','cream',0,.068,d-.032,w,.087,.064);
    const partition=local(group(id,label+' · glazing'),label+' · screen',X(x),0,Z(z),heading);
    if (screenAcrossFront) {
      const fixedWidth=w*.48;
      const centreX=(fixedWidth-w)/2;
      box(partition,'Fixed tempered glass','glass',centreX,1.008,d-.032,fixedWidth,1.93,.014);
      box(partition,'Glass mounting channel','black',centreX,.111,d-.032,fixedWidth,.026,.022);
      box(partition,'Glass wall channel','black',-w*.5+.01,1.008,d-.032,.022,1.93,.025);
    } else {
      const fixedLength=d*.70;
      box(partition,'Fixed tempered glass','glass',w*.5-.012,1.008,fixedLength*.5,.014,1.93,fixedLength);
      box(partition,'Glass mounting channel','black',w*.5-.012,.062,fixedLength*.5,.023,.027,fixedLength);
      box(partition,'Glass wall channel','black',w*.5-.012,1.008,.01,.026,1.93,.023);
    }
    box(p,'Linear drain','metal',0,.051,.13,w-.13,.008,.044);
    box(p,'Drain slot','black',0,.057,.13,w-.17,.005,.013);
    rod(p,'Rainfall riser','black',0,1.50,.051,.012,1.11);
    box(p,'Shower mixing bar','black',0,.991,.062,.203,.043,.064);
    box(p,'Overhead shower arm','black',0,2.052,.176,.026,.026,.28);
    rod(p,'Rainfall disc','black',0,2.014,.306,.122,.033);
    rod(p,'Handset rail','black',w*-.25,1.33,.051,.009,.50);
    const handset=rod(p,'Hand shower','black',w*-.25,1.52,.075,.024,.138);
    handset.rotation.x=.2;
  }
  toilet('bath1','Left en suite WC',61,635,Math.PI/2);
  toilet('bath2','Right en suite WC',741,52,0);
  toilet('wc','Visitor WC',435,710,Math.PI);
  // Mount on the short wall opposite the pan, toward the adjoining shower room.
  const basin=local(group('wc','Visitor WC handwash basin','furniture'),'Wall-hung ceramic basin',X(427),0,Z(533)+.1125);
  const bowlProfile=[[0,.738],[.42,.735],[.77,.753],[.95,.795],[1,.837],[.99,.848],[.94,.854],[.87,.847],[.78,.821],[.64,.792],[.37,.773],[.12,.768],[0,.768]];
  const bowlGeometry=new THREE.LatheGeometry(bowlProfile.map(([radius,height])=>new THREE.Vector2(radius,height)),48);
  render(basin,'Hollow porcelain bowl',bowlGeometry,'white',0,0,.126,.18,1,.105);
  box(basin,'Ceramic tap ledge','white',0,.826,.032,.32,.048,.064);
  rod(basin,'Pop-up waste','metal',0,.77,.126,.016,.004);
  rod(basin,'Single-lever mixer','black',-.079,.900,.035,.014,.104);
  box(basin,'Mixer lever','black',-.079,.955,.044,.018,.012,.055);
  box(basin,'Basin spout','black',-.079,.932,.071,.023,.019,.077);
  rod(basin,'Waste tailpiece','metal',0,.693,.126,.016,.094);
  rod(basin,'Bottle trap','metal',0,.627,.126,.029,.079);
  const wasteArm=rod(basin,'Trap wall connection','metal',0,.647,.064,.015,.128);
  wasteArm.rotation.x=Math.PI/2;

  vanity('bath1','Left en suite vanity',189,709,Math.PI,.49);
  vanity('bath2','Right en suite vanity',594,273,Math.PI/2,.45);
  shower('bath1','Left walk-in shower',373,630,-Math.PI/2,M(158),M(115),true);
  shower('bath2','Right walk-in shower',642,52,0,M(96),M(145));
  function fan(id,x,z,rotation) {
    const p=local(group(id,'Extractor fan'), 'Extractor grille',X(x),2.37,Z(z),rotation);
    box(p,'Extractor housing','white',0,0,0,.20,.20,.037);
    for(let i=0;i<5;i++)box(p,'Vent louvre','metal',0,-.055+i*.027,.024,.135,.009,.012);
  }
  fan('bath1',61,678,Math.PI/2);
  fan('wc',449,549,0);
  fan('bath2',744,53,0);

  // One modelled accommodation level: the base edge is schematic, without foundations.
  const base=group(shell,'Unit floor plate and edge','base');
  box(base,'Floor plate','concrete',X(645),-.15,Z(604),M(1222),.24,M(1160));
  box(base,'Front edge band','trim',X(645),-.105,Z(1185),M(1222),.09,.045);
  const guard=group('balcony','Balcony guard','base');
  const gZ=Z(1173), xLo=X(352), xHi=X(1241);
  for (const [a,b] of [[xLo,X(619)],[X(619),X(930)],[X(930),xHi]]) {
    const width=b-a;
    for(const y of [.165,.935])box(guard,'Horizontal guard rail','black',(a+b)/2,y,gZ,width,.045,.04);
    for(let i=1,n=Math.ceil(width/.135);i<n;i++) {
      box(guard,'Guard baluster','metal',a+i*width/n,.55,gZ,.018,.745,.02);
    }
    box(guard,'Timber handrail','oak',(a+b)/2,1.019,gZ,width,.07,.073);
  }
  const sideLen=M(164), sideMid=Z((1009+1173)/2);
  for(const y of [.165,.935])box(guard,'Return guard rail','black',xHi,y,sideMid,.04,.045,sideLen);
  box(guard,'Return handrail','oak',xHi,1.019,sideMid,.073,.07,sideLen);
  for(let n=1;n<=10;n++)box(guard,'Return guard baluster','metal',xHi,.55,Z(1009)+n*sideLen/11,.02,.745,.018);
  const posts=group('balcony','Balcony column line');
  [619,930,1241].forEach((u,i)=>{
    box(posts,'Balcony post '+(i+1),'plaster',X(u),WALL_HEIGHT/2,gZ,.18,WALL_HEIGHT,.18);
    box(posts,'Column foot '+(i+1),'stone',X(u),.10,gZ,.20,.20,.20);
    box(posts,'Column cap '+(i+1),'cream',X(u),WALL_HEIGHT-.075,gZ,.22,.15,.22);
  });
  box(posts,'Perimeter balcony beam','plaster',(xLo+xHi)/2,2.775,gZ,xHi-xLo+.15,.25,.21);
  box(posts,'Balcony return beam','plaster',xHi,2.775,sideMid,.21,.25,sideLen);

  const ceiling=group(shell,'Apartment ceiling and balcony soffit','ceiling');
  box(ceiling,'Ceiling finish at unit boundary','cream',X(645),WALL_HEIGHT+.025,Z(605),M(1222),.05,M(1160));
}
