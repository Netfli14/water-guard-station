import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Vec = [number,number,number];
const half = Math.PI / 2;
type Paint = T.MeshStandardMaterial;

function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = width; c.height = height;
  draw(c.getContext("2d")!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Merge the fixed parts of each moving assembly by finish. A header strip of
// individual metal pins costs the same draw call as one pin.
function batch(group: T.Group) {
  const sets = new Map<Paint,T.BufferGeometry[]>();
  for (const child of group.children) {
    const m = child as T.Mesh<T.BufferGeometry,Paint>;
    m.updateMatrix();
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    g.applyMatrix4(m.matrix);
    if (!sets.has(m.material)) sets.set(m.material,[]);
    sets.get(m.material)!.push(g);
    if (g !== m.geometry) m.geometry.dispose();
  }
  group.clear();
  for (const [paint, geos] of sets) {
    const merged = mergeGeometries(geos);
    group.add(new T.Mesh(merged,paint));
    geos.forEach(g=>g.dispose());
  }
}

// An illustrative cutaway based on RC-01's deck, front camera and board photos.
// Positions use model units, not fabrication dimensions.
export function makeHardware() {
  const finish = (color: number, metalness = .08, roughness = .42) =>
    new T.MeshStandardMaterial({color,metalness,roughness});
  const grain = texture(256,256,ctx=>{
    const data = ctx.createImageData(256,256);
    let seed = 991;
    for(let i=0; i<data.data.length; i+=4) {
      seed = (seed*16807)%2147483647;
      const g = 197 + seed%49;
      data.data.set([g,g,g,255],i);
    }
    ctx.putImageData(data,0,0);
  });
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(3,2);
  const alu = finish(0xc5d1db,.64,.35);
  alu.map = grain; alu.bumpMap = grain; alu.bumpScale = .002;
  const steel = finish(0xb4c1cc,.78,.26);
  const bright = finish(0xf3f7ff,.62,.24);
  const navy = finish(0x112036,.28,.38);
  const black = finish(0x0c1017,.2,.38);
  const glass = finish(0x061632,.46,.12);
  const pcb = finish(0x07534c,.25,.44);
  const gold = finish(0xce964a,.69,.26);
  const blue = finish(0x075dcd,.16,.31);
  const stripe = finish(0x163a79,.16,.3);
  const white = finish(0xe3e9f0,.03,.38);
  const red = finish(0xbc3025);
  const yellow = finish(0xffba36);
  const body = new T.Group(), lid = new T.Group(), board = new T.Group();
  const optics = new T.Group(), sensors = new T.Group();
  const floats = [new T.Group(),new T.Group()];
  const add = (parent: T.Group, geometry:T.BufferGeometry, paint:Paint, xyz:Vec) => {
    const mesh = new T.Mesh(geometry,paint);
    mesh.position.set(...xyz); parent.add(mesh);
    return mesh;
  };
  function box(g:T.Group, m:Paint, p:Vec, size:Vec, bevel=0) {
    return add(g,bevel ? new RoundedBoxGeometry(...size,1,bevel) : new T.BoxGeometry(...size),m,p);
  }
  function tube(g:T.Group, m:Paint, p:Vec, r:number, length:number, axis:"x"|"y"|"z"="y", sides=24) {
    const mesh = add(g,new T.CylinderGeometry(r,r,length,r<.04?Math.min(12,sides):sides),m,p);
    if (axis==="z") mesh.rotation.x = half;
    if (axis==="x") mesh.rotation.z = half;
    return mesh;
  }
  function wire(g:T.Group, paint:Paint, radius:number, ...pos:Vec[]) {
    const curve = new T.CatmullRomCurve3(pos.map(p => new T.Vector3(...p)));
    add(g,new T.TubeGeometry(curve,18,radius,6,false),paint,[0,0,0]);
  }
  function decal(g:T.Group,p:Vec,w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void,aspect=1) {
    const m = new T.MeshStandardMaterial({map:texture(512,512/aspect,draw),alphaTest:.35,roughness:.46});
    return add(g,new T.PlaneGeometry(w,h),m,p);
  }
  // PVC pontoons with end caps, coupling seams and the side markings.
  for (const [i, f] of floats.entries()) {
    const side = i===0 ? -1 : 1;
    tube(f,white,[0,0,0],.258,3.18,"z",48);
    for (const end of [-1,1]) {
      tube(f,white,[0,0,end*1.45],.267,.37,"z",48);
      tube(f,bright,[0,0,end*1.256],.26,.009,"z",48);
      const cap = add(f,new T.SphereGeometry(.267,40,20),white,[0,0,end*1.633]);
      cap.scale.z = .44;
    }
    const print = decal(f,[side*.228,.126,.04],1.42,.16,ctx=>{
      ctx.fillStyle="#092963";
      ctx.font="800 44px Arial"; ctx.fillText("WATER GUARD",118,47);
      ctx.beginPath(); ctx.moveTo(0,58); ctx.quadraticCurveTo(88,9,118,51); ctx.lineTo(448,51);
      ctx.quadraticCurveTo(236,53,128,59); ctx.quadraticCurveTo(72,74,0,58); ctx.fill();
      ctx.fillStyle="#005bf4";
      for(let k=0;k<3;k++) ctx.fillRect(458+k*16,4,11,54);
    },8);
    print.rotation.order="YXZ"; print.rotation.y=half*side; print.rotation.x=-.5;
    for (const z of [-1.53,-.56]) {
      box(f,steel,[0,.249,z],[.37,.054,.12],.012);
      for (const x of [-.14,.14]) tube(f,bright,[x,.28,z],.021,.022,"y",8);
    }
  }
  // Lower tray and aluminium lid with screw heads, hinges and photovoltaic cells.
  box(body,alu,[0,.298,0],[3.34,.06,1.25],.02);
  for(const s of [-1,1]) {
    box(body,alu,[0,.432,s*.615],[3.34,.254,.032],.005);
    box(body,alu,[s*1.657,.432,0],[.036,.255,1.22],.004);
    box(body,black,[0,.56,s*.615],[3.32,.012,.025]);
    box(body,steel,[0,.28,s*.64],[3.39,.042,.045],.012);
    for(const x of [-1.57,-.83,.83,1.57]) {
      tube(body,steel,[x,.444,s*.639],.026,.03,"z",10);
      tube(body,black,[x,.444,s*.655],.009,.006,"z",6);
    }
    for(const z of [-.48,0,.48]) tube(body,steel,[s*1.68,.44,z],.029,.029,"x",10);
    box(lid,steel,[s*.86,.038,-.348],[.104,.026,.56],.01);
    tube(lid,bright,[s*.86,.059,-.625],.033,.17,"x");
    for(const z of [-.13,-.28,-.45]) tube(lid,bright,[s*.86,.056,z],.025,.016,"y",10);
    for(const z of [-.54,.54]) tube(lid,steel,[s*1.58,.028,z],.018,.014,"y",8);
  }
  box(lid,alu,[0,0,0],[3.39,.043,1.29],.015);
  box(lid,black,[1.256,.036,0],[.51,.032,.85],.014);
  for(let z=0;z<9;z++) for(let x=0;x<3;x++)
    box(lid,glass,[1.256+(x-1)*.154,.055,(z-4)*.088],[.148,.006,.082]);
  for(const x of [1.18,1.332]) box(lid,steel,[x,.057,0],[.003,.002,.8]);
  const badge = decal(lid,[0,.026,-.092],.54,.54,ctx=>{
    ctx.fillStyle="#102753"; ctx.strokeStyle="#edf7ff"; ctx.lineWidth=15;
    ctx.beginPath(); ctx.moveTo(58,64); ctx.quadraticCurveTo(255,-24,454,64);
    ctx.lineTo(445,234); ctx.quadraticCurveTo(409,403,256,485);
    ctx.quadraticCurveTo(91,399,67,234); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(125,208); ctx.bezierCurveTo(134,65,320,38,391,168);
    ctx.bezierCurveTo(302,83,223,188,125,208); ctx.fillStyle="#edf7ff"; ctx.fill();
    ctx.font="bold 65px Arial"; ctx.textAlign="center"; ctx.fillText("WATER",256,289); ctx.fillText("GUARD",256,359);
  });
  badge.rotation.x=-half;
  wire(lid,black,.012,[0,.061,.49],[.14,.118,.22],[.4,.071,-.23],[.61,.041,-.6],[.69,.008,-.67]);

  // Front optical module and the two ultrasonic transducers directly under it.
  box(optics,black,[0,.019,0],[.361,.064,.17],.025);
  box(optics,navy,[0,.111,0],[.139,.16,.088],.016);
  box(optics,black,[0,.168,.014],[.621,.208,.136],.067);
  box(optics,navy,[0,.168,.079],[.593,.176,.019],.009);
  for(const [r,z,m] of [[.094,.092,black],[.075,.105,steel],[.069,.115,black],[.055,.124,glass],[.032,.128,navy]] as const)
    tube(optics,m,[0,.168,z],r,.016,"z",40);
  add(optics,new T.SphereGeometry(.039,24,12),glass,[0,.168,.128]).scale.z=.42;
  for(const x of [-.218,-.16,.16,.218]) {
    tube(optics,steel,[x,.168,.091],.015,.009,"z");
    tube(optics,glass,[x,.168,.097],.01,.007,"z");
  }
  box(optics,blue,[0,-.146,.132],[.314,.144,.023],.008);
  box(optics,black,[0,-.16,.113],[.126,.078,.032]);
  for(const x of [-.08,.08]) {
    tube(optics,bright,[x,-.148,.184],.064,.082,"z",32);
    tube(optics,steel,[x,-.148,.226],.053,.008,"z");
    tube(optics,black,[x,-.148,.231],.046,.006,"z");
    for(let y=-4;y<=4;y++) box(optics,navy,[x,-.148+y*.009,.235],[Math.sqrt(.002-(y*.009)**2)*2,.003,.003]);
  }

  // Controller board, pin headers, shielded radio, relay, terminals and wiring.
  box(board,pcb,[0,0,0],[1.57,.035,.91],.013);
  box(board,navy,[-.29,.043,0],[.812,.055,.431],.022);
  box(board,steel,[-.44,.099,0],[.322,.076,.33],.019);
  const stamp = decal(board,[-.44,.139,0],.291,.229,ctx=>{
    ctx.fillStyle="#263a48";ctx.font="bold 106px Arial";ctx.fillText("ESP32",54,267);
    for(let i=0;i<8;i++)ctx.fillRect(66+i*45,319,24,42);
  });
  stamp.rotation.x=-half;
  for(const z of [-1,1]) {
    box(board,black,[-.28,.08,z*.244],[.86,.052,.054]);
    for(let i=0;i<19;i++) {
      const x=-.667+i*.043;
      box(board,gold,[x,.103,z*.243],[.014,.074,.014]);
      box(board,gold,[x,.025,z*.328],[.009,.005,.114]);
    }
    for(const x of [-.73,.73]) tube(board,gold,[x,.026,z*.39],.029,.021);
  }
  for(let i=0;i<4;i++) {
    box(board,black,[-.186+i*.074,.085,0],[.056,.044,.138]);
    for (let j=-2;j<=2;j++) box(board,steel,[-.186+i*.074,.079,j*.03],[.072,.012,.009]);
  }
  box(board,blue,[.373,.104,-.156],[.358,.159,.292],.016);
  box(board,black,[.395,.071,.191],[.28,.094,.202],.012);
  box(board,steel,[.053,.102,.0],[.142,.07,.148],.008);
  for(let i=0;i<6;i++) {
    const z=-.305+.125*i;
    box(board,blue,[.67,.084,z],[.164,.12,.115],.01);
    tube(board,steel,[.669,.15,z],.037,.014);
    box(board,black,[.67,.16,z],[.054,.006,.009]);
  }
  for (const [i,color] of [red,yellow,black,blue].entries()) {
    const j=i*.065;
    wire(board,color,.013,[-.6+j,.12,.245],[-.56+j,.23,.34],[.2+j,.24,.34-j],[.4+j,.075,.328-j]);
  }
  // Three different sensor housings hanging from the starboard side.
  for (const [i,color] of [black,blue,red].entries()) {
    const z=.31-.31*i;
    for (const [k,paint] of [black,i===0?red:yellow].entries()) {
      wire(sensors,paint,.009,[0,.491,z+k*.024],[.104,.472,z+k*.026],[.207,.33,z+k*.021],[.257,.19,z+k*.02]);
    }
    if (i===0) {
      box(sensors,pcb,[.257,-.047,z],[.035,.517,.145],.012);
      box(sensors,black,[.277,-.01,z],[.035,.293,.126],.011);
      box(sensors,glass,[.301,-.01,z],[.019,.245,.094]);
      for(let k=0;k<5;k++) tube(sensors,gold,[.279,-.21,z-.054+.026*k],.008,.017,"x");
    } else {
      tube(sensors,color,[.257,.023,z],i===1?.101:.056,.337);
      tube(sensors,steel,[.257,.125,z],i===1?.104:.062,.028);
      tube(sensors,white,[.257,-.167,z],i===1?.082:.042,.09);
      tube(sensors,navy,[.257,-.236,z],.039,.067);
    }
  }
  const all = [...floats,body,lid,board,optics,sensors];
  all.forEach(batch);
  return {all, floats,body,lid,board,optics,sensors};
}
