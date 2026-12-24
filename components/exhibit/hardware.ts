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
      const g = 211 + seed%37;
      data.data.set([g,g,g,255],i);
    }
    ctx.putImageData(data,0,0);
  });
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(3,2);
  const alu = finish(0xc7cbc8,.56,.39);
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
  const white = finish(0xeeeae4,.03,.47);
  const pvc=white.clone();
  pvc.map=texture(256,256,ctx=>{
    ctx.fillStyle="#fff";ctx.fillRect(0,0,256,256);
    let n=727;
    const rand=()=>((n=n*16807%2147483647)/2147483647);
    for(let k=0;k<1600;k++){
      ctx.fillStyle="rgba(104,87,70,"+rand()*.2+")";
      ctx.fillRect(rand()*256,rand()*256,rand()*1.4,rand()*1.9);
    }
    const edge=ctx.createLinearGradient(0,0,0,256);
    edge.addColorStop(0,"#856f5138");edge.addColorStop(.08,"#ffffff00");
    edge.addColorStop(.92,"#ffffff00");edge.addColorStop(1,"#856f5138");
    ctx.fillStyle=edge;ctx.fillRect(0,0,256,256);
  });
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
      tube(f,pvc,[0,0,end*1.45],.267,.37,"z",48);
      tube(f,bright,[0,0,end*1.256],.26,.009,"z",48);
      const cap = add(f,new T.SphereGeometry(.267,40,20),pvc,[0,0,end*1.633]);
      cap.scale.z = .29;
    }
    const print = decal(f,[side*.228,.126,.04],1.42,.16,ctx=>{
      ctx.fillStyle="#092963";
      ctx.font="800 36px Arial"; ctx.fillText("WATER GUARD",187,40,250);
      ctx.beginPath();ctx.moveTo(1,60);ctx.quadraticCurveTo(32,24,95,40);
      ctx.quadraticCurveTo(110,26,108,10);ctx.quadraticCurveTo(127,36,158,32);
      ctx.bezierCurveTo(210,29,225,55,269,44);ctx.lineTo(444,44);
      ctx.quadraticCurveTo(205,56,140,46);ctx.quadraticCurveTo(47,37,1,60);ctx.fill();
      ctx.fillStyle="#005bf4";
      ctx.beginPath();ctx.moveTo(2,63);ctx.quadraticCurveTo(57,41,144,50);
      ctx.lineTo(278,51);ctx.quadraticCurveTo(240,61,135,55);ctx.quadraticCurveTo(59,49,2,63);ctx.fill();
      for(let k=0;k<3;k++) ctx.fillRect(458+k*16,4,11,54);
    },8);
    print.rotation.order="YXZ"; print.rotation.y=half*side; print.rotation.x=-.5;
    for (const z of [-1.53,-.56]) {
      box(f,steel,[0,.249,z],[.37,.054,.12],.012);
      for (const x of [-.14,.14]) tube(f,bright,[x,.28,z],.021,.022,"y",8);
    }
  }
  // Cross rails, bolted angle brackets and a fine hanging collection mesh.
  for(const z of [-.61,.62]){
    tube(body,white,[0,.251,z],.049,3.49,"x");
    for(const side of [-1,1]){
      tube(body,steel,[side*1.747,.251,z],.047,.009,"x");
      tube(body,black,[side*1.753,.251,z],.035,.006,"x");
      box(body,alu,[side*1.448,.272,z+.052],[.194,.134,.018],.004);
      for(const d of [-1,1]) tube(body,steel,[side*1.448+.056*d,.274,z+.066],.021,.017,"z",8);
    }
  }
  const meshPrint=texture(64,64,ctx=>{
    ctx.fillStyle="#182534";ctx.fillRect(0,0,64,64);
    ctx.strokeStyle="#536374";ctx.lineWidth=1.9;ctx.beginPath();
    ctx.moveTo(0,0);ctx.lineTo(64,64);ctx.moveTo(64,0);ctx.lineTo(0,64);ctx.stroke();
  });
  meshPrint.wrapS=meshPrint.wrapT=T.RepeatWrapping;
  meshPrint.repeat.set(64,30);
  const net=finish(0x98a3b1,.04,.8);net.map=meshPrint;net.side=T.DoubleSide;
  const cloth=new T.PlaneGeometry(2.18,1.11,22,12);
  const pos=cloth.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getY(i);
    const sag=Math.cos(x*1.434)*Math.cos(z*2.83);
    pos.setXYZ(i,x,.194-(.349+.015*Math.cos(17*x))*sag,z);
  }
  cloth.computeVertexNormals();
  add(body,cloth,net,[0,0,0]);
  for(const x of [-1.09,1.09]) box(body,black,[x,.19,0],[.03,.04,1.15]);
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
    for(const d of [-1,0,1])tube(lid,d===0?steel:bright,[s*.86+d*.056,.059,-.625],.033,.052,"x");
    tube(lid,steel,[s*.86,.059,-.625],.014,.198,"x");
    for(const z of [-.13,-.28,-.45]) {
      for(const angle of [-.68,.89]) box(lid,navy,[s*.86,.065,z],[.03,.003,.005]).rotation.y=angle;
    }
    for(const x of [-1.57,-.83,.83,1.57]) {
      box(body,steel,[x,.417,s*.636],[.086,.138,.006],.002);
      tube(body,bright,[x,.444,s*.64],.032,.014,"z",16);
      tube(body,steel,[x,.38,s*.642],.013,.01,"z",8);
    }
    for(const z of [-.56,.56]){
      box(body,steel,[s*1.56,.342,z],[.15,.018,.068]);
      tube(body,gold,[s*1.56,.37,z],.021,.05,"y",6);
    }
    for(const z of [-.13,-.28,-.45]) tube(lid,bright,[s*.86,.056,z],.025,.016,"y",10);
    for(const z of [-.54,.54]) tube(lid,steel,[s*1.58,.028,z],.018,.014,"y",8);
  }
  box(lid,alu,[0,0,0],[3.39,.043,1.29],.015);
  box(lid,steel,[1.256,.027,0],[.534,.018,.876],.006);
  for(const x of [-1.55,1.55])for(const z of [-.52,.52])tube(lid,steel,[x,-.054,z],.021,.078,"y",10);
  box(lid,black,[1.256,.036,0],[.51,.032,.85],.014);
  for(let z=0;z<9;z++) for(let x=0;x<3;x++)
    box(lid,glass,[1.256+(x-1)*.154,.055,(z-4)*.088],[.148,.006,.082]);
  for(const x of [1.18,1.332]) box(lid,steel,[x,.057,0],[.003,.002,.8]);
  const badge = decal(lid,[0,.026,-.092],.54,.54,ctx=>{
    ctx.fillStyle="#f7f9fd"; ctx.strokeStyle="#102753"; ctx.lineWidth=14;
    ctx.beginPath(); ctx.moveTo(58,64); ctx.quadraticCurveTo(255,-24,454,64);
    ctx.lineTo(445,234); ctx.quadraticCurveTo(409,403,256,485);
    ctx.quadraticCurveTo(91,399,67,234); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle="#102753";ctx.beginPath();ctx.moveTo(131,207);
    ctx.bezierCurveTo(110,119,209,74,237,71);ctx.lineTo(217,39);
    ctx.bezierCurveTo(269,45,361,74,390,145);ctx.quadraticCurveTo(324,129,287,145);
    ctx.quadraticCurveTo(263,141,241,119);ctx.lineTo(247,140);
    ctx.quadraticCurveTo(97,141,205,221);ctx.quadraticCurveTo(315,246,367,184);
    ctx.quadraticCurveTo(258,310,131,207);ctx.fill();
    ctx.font="italic 900 66px Arial"; ctx.textAlign="center";ctx.fillText("WATER",256,312);
    ctx.fillText("GUARD",256,372);
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(348,112,6,0,7);ctx.fill();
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
  // Lens retaining rings, iris, status LEDs and adjustable camera clamp.
  for(let i=0;i<40;i++){
    const angle=i*Math.PI/20;
    box(optics,navy,[Math.cos(angle)*.084,.168+Math.sin(angle)*.084,.104],[.014,.004,.011]).rotation.z=angle;
  }
  for(const [radius,depth,mat] of [[.023,.143,navy],[.017,.145,black],[.009,.147,glass]] as const)
    tube(optics,mat,[0,.168,depth],radius,.003,"z",24);
  const highlight=finish(0x8aceff,.16,.09);
  highlight.emissive.setHex(0x4274a5);
  tube(optics,highlight,[-.021,.19,.144],.007,.003,"z");
  tube(optics,highlight,[-.03,.198,.139],.003,.003,"z");
  for(const sign of [-1,1]) {
    for(let i=0;i<4;i++){
      box(optics,black,[sign*.269,.143+i*.018,.0895],[.021,.005,.003]);
    }
    box(optics,black,[sign*.093,.037,0],[.038,.089,.121],.012);
    tube(optics,steel,[sign*.116,.05,0],.022,.016,"x",8);
    for(const x of [.137,.022]) tube(optics,steel,[x*sign,-.092,.148],.008,.012,"z",12);
  }
  for(let j=0;j<4;j++){
    box(optics,gold,[.019*(j-1.5),-.131,.152],[.009,.03,.01]);
  }
  box(optics,blue,[0,-.146,.132],[.314,.144,.023],.008);
  box(optics,black,[0,-.16,.113],[.126,.078,.032]);
  for(const x of [-.08,.08]) {
    tube(optics,bright,[x,-.148,.184],.064,.082,"z",32);
    tube(optics,steel,[x,-.148,.226],.053,.008,"z");
    tube(optics,black,[x,-.148,.231],.046,.006,"z");
    for(let j=-4;j<=4;j++)box(optics,steel,[x+j*.009,-.148,.235],[.0013,Math.sqrt(.002-(j*.009)**2)*2,.001]);
    for(let y=-4;y<=4;y++) box(optics,navy,[x,-.148+y*.009,.235],[Math.sqrt(.002-(y*.009)**2)*2,.003,.003]);
  }

  // Match the team's perforated board, viewed with the ESP32 along the left edge.
  // Paint the plated holes in a single texture to keep the draw cost low.
  const indigo=finish(0x143876,.22,.4), mask=finish(0x9d1c32,.1,.45);
  const silver=finish(0xe6e7d9,.43,.36), copper=finish(0xd89557,.54,.21);
  const rubber=finish(0x212225,.1,.55), cream=finish(0xeee4cd,.04,.34);
  const orange=finish(0xf06c23), green=finish(0x168451);
  box(board,pcb,[0,0,0],[1.57,.035,.94],.012);
  const perf=decal(board,[0,.0188,0],1.55,.92,ctx=>{
    ctx.fillStyle="#114f40";ctx.fillRect(0,0,512,302);
    for(let z=0;z<27;z++) for(let x=0;x<46;x++){
      const u=8+x*11,v=7+z*11;
      ctx.fillStyle=(x===0||x===45)?"#ddb676":"#b5c8bd";
      ctx.beginPath();ctx.arc(u,v,4.4,0,7);ctx.fill();
      ctx.fillStyle="#122326";ctx.beginPath();ctx.arc(u,v,2.45,0,7);ctx.fill();
    }
  },1.7);
  perf.rotation.x=-half;
  function standoff(x:number,z:number,r=.027) {
    tube(board,gold,[x,.025,z],r,.096,"y",6);
    tube(board,steel,[x,.074,z],r*.88,.014,"y",12);
    for(const a of [-.75,.82]) box(board,black,[x,.082,z],[r*1.16,.002,.005]).rotation.y=a;
  }
  function topLabel(x:number,y:number,z:number,w:number,h:number,lines:string[],bg:string,ink:string,rot=0){
    const face=decal(board,[x,y,z],w,h,ctx=>{
      ctx.fillStyle=bg;ctx.fillRect(0,0,512,256);
      ctx.strokeStyle=ink;ctx.lineWidth=4;ctx.strokeRect(11,11,490,234);
      ctx.fillStyle=ink;ctx.textAlign="center";
      const height=200/lines.length;
      lines.forEach((line,i)=>{
        ctx.font="bold "+Math.floor(height*.78)+"px monospace";
        ctx.fillText(line,256,20+height*(i+.88),450);
      });
    },2);
    face.rotation.order="YXZ";face.rotation.y=rot;face.rotation.x=-half;
  }
  function chip(x:number,z:number,y=.09,size=.071){
    box(board,black,[x,y,z],[size,.022,size]);
    for(let j=-2;j<=2;j++){
      box(board,silver,[x+j*size*.19,y-.003,z],[.005,.006,size+.02]);
      box(board,silver,[x,y-.003,z+j*size*.19],[size+.02,.006,.005]);
    }
  }
  function smd(x:number,z:number,y=.086){
    box(board,silver,[x,y,z],[.03,.012,.016]);
    box(board,rubber,[x,y+.002,z],[.018,.014,.017]);
  }
  for(const x of [-.745,.745])for(const z of [-.432,.432])standoff(x,z);
  // Antenna traces, shield, header rows and USB shell.
  box(board,black,[-.59,.058,-.14],[.288,.029,.614],.005);
  box(board,rubber,[-.59,.081,-.367],[.201,.02,.106]);
  for(let i=0;i<8;i++){
    box(board,gold,[-.669+i*.022,.092,-.37],[.006,.003,.049]);
    box(board,gold,[-.658+i*.022,.092,i%2?-.393:-.347],[.025,.003,.005]);
  }
  box(board,steel,[-.59,.099,-.248],[.205,.062,.19],.009);
  topLabel(-.59,.131,-.248,.192,.166,["ESP32","WROOM"],"#c5c4bd","#3b4045",half);
  chip(-.59,-.006);
  for(const s of [-1,1]){
    const x=-.59+s*.128;
    for(let j=0;j<19;j++){
      const z=-.408+j*.03;
      tube(board,silver,[x,.076,z],.009,.009,"y",8);
      box(board,gold,[x,.083,z],[.008,.013,.008]);
    }
    for(let j=0;j<7;j++)smd(-.59+s*.078,-.115+.022*j);
    box(board,steel,[-.59+s*.083,.087,.092],[.055,.024,.059]);
    tube(board,black,[-.59+s*.083,.107,.092],.017,.018);
  }
  box(board,bright,[-.59,.104,.132],[.088,.062,.089],.009);
  box(board,black,[-.59,.104,.177],[.07,.04,.005]);
  box(board,steel,[-.59,.103,.18],[.053,.009,.008]);
  // Two navigation modules, serial adapter, relay board and power converters.
  for(const [x,z] of [[.045,-.256],[.014,.254]]){
    box(board,indigo,[x,.054,z],[.348,.034,.264],.008);
    box(board,silver,[x-.02,.098,z],[.126,.055,.147],.009);
    topLabel(x-.02,.127,z,.118,.132,["GNSS","NEO"],"#dfded8","#24262d",half);
    for(const s of [-1,1]){
      for(const d of [-1,1])standoff(x+s*.147,z+d*.108,.017);
      for(let j=0;j<4;j++)smd(x-.063+j*.04,z+s*.096);
    }
    tube(board,gold,[x+.111,.088,z+.04],.025,.032);
    tube(board,black,[x+.111,.105,z+.04],.012,.004);
    chip(x+.098,z-.048,.087,.055);
  }
  box(board,mask,[-.303,.06,-.168],[.173,.033,.53],.006);
  chip(-.303,-.165,.101,.099);
  for(let i=0;i<6;i++){
    smd(-.335,-.363+i*.023);
    smd(-.273,-.363+i*.023);
    box(board,black,[-.368+i*.026,.105,.012],[.024,.064,.133]);
  }
  box(board,steel,[-.303,.107,-.398],[.085,.06,.096],.005);
  box(board,black,[-.303,.107,-.447],[.064,.029,.005]);
  box(board,mask,[.402,.058,-.016],[.48,.029,.238],.009);
  box(board,blue,[.395,.15,-.016],[.205,.155,.162],.013);
  topLabel(.395,.229,-.016,.19,.145,["SONGLE","SRD-05VDC","10A 250VAC"],"#1757ae","#cee6f7");
  for(const x of [.226,.56]) for(let i=0;i<3;i++){
    const z=-.075+i*.059;
    box(board,indigo,[x,.118,z],[.094,.086,.057],.004);
    tube(board,silver,[x,.164,z],.019,.012);
    box(board,black,[x,.172,z],[.032,.004,.005]).rotation.y=i*.7;
  }
  for(const s of [-1,1]){
    const z=s*.277;
    box(board,indigo,[.468,.058,z],[.374,.032,.206],.009);
    box(board,black,[.468,.102,z],[.127,.062,.129],.005);
    tube(board,copper,[.468,.138,z],.061,.042);
    tube(board,rubber,[.468,.168,z],.056,.026);
    topLabel(.468,.182,z,.078,.046,["470"],"#1b1a1c","#998e83");
    for(const x of [.34,.596]){
      tube(board,black,[x,.115,z-.034],.041,.098);
      tube(board,silver,[x,.166,z-.034],.038,.007);
      box(board,black,[x,.171,z-.034],[.051,.003,.004]);
      for(let j=0;j<3;j++)smd(x,z+.021+j*.023);
    }
  }
  for (const [i,color] of [blue,green,orange,black,cream,red].entries()) {
    const k=i*.023, end=i<2?.045:i<4?.56:.226;
    wire(board,color,.008,[-.424+k,.099,.078],[-.38+k,.178,.15],
        [-.09+k,.201,.309-k],[end-.041,.21,.242-k],[end,.159,.066-k]);
  }
  wire(board,orange,.009,[-.35,.13,.03],[-.11,.182,-.09],[.107,.153,-.41],[.64,.09,-.421]);
  wire(board,black,.009,[-.37,.13,.04],[-.108,.189,-.07],[.125,.158,-.387],[.64,.09,-.396]);
  // The prototype photo shows a long screen board, a forked housing
  // on a flat ribbon cable, and a thin comb of exposed copper tracks.
  for(const [i,paint] of [red,black].entries()){
    wire(sensors,paint,.007,[0,.491,.19+i*.018],[.14,.422,.225],[.22,.29,.33-i*.023],[.257,.195,.31-i*.018]);
  }
  box(sensors,pcb,[.257,-.065,.31],[.021,.528,.15],.003);
  box(sensors,black,[.278,.019,.31],[.028,.241,.134],.007);
  box(sensors,steel,[.293,.019,.31],[.003,.22,.107]);
  box(sensors,glass,[.296,.019,.31],[.004,.211,.097]);
  for(const s of [-1,1]){
    box(sensors,silver,[.269,.178,.31+.043*s],[.004,.04,.061]);
    for(let i=0;i<5;i++){
      box(sensors,silver,[.271,-.131-i*.03,.31+s*.056],[.009,.017,.029]);
      box(sensors,black,[.277,-.131-i*.03,.31+s*.056],[.006,.013,.016]);
    }
  }
  for(let i=0;i<2;i++){
    box(sensors,steel,[.278,-.139-i*.045,.31],[.013,.041,.041]);
    tube(sensors,rubber,[.293,-.139-i*.045,.31],.015,.014,"x");
  }
  for(let k=0;k<7;k++) box(sensors,silver,[.276,-.25+k*.007,.31],[.009,.004,.089]);
  box(sensors,black,[.278,-.229,.31],[.026,.061,.062]);
  for(let k=0;k<5;k++) tube(sensors,gold,[.274,-.301,.255+.027*k],.008,.014,"x");
  box(sensors,white,[.26,-.337,.31],[.051,.038,.122],.004);
  box(sensors,black,[.26,-.377,.31],[.039,.069,.053],.004);
  for(let i=0;i<3;i++){
    const z=(i-1)*.012;
    wire(sensors,i===0?silver:white,.007,[0,.49,z],[.148,.448,z],[.237,.245,z+.04],[.254,-.068,z]);
  }
  const polymer=finish(0xa5c2d1,.04,.28);
  tube(sensors,blue,[.257,-.085,0],.108,.04,"y",16);
  tube(sensors,polymer,[.257,-.15,0],.091,.093);
  tube(sensors,steel,[.257,-.192,0],.084,.021);
  for(const s of [-1,1]){
    box(sensors,blue,[.257,-.112,.101*s],[.075,.09,.022],.006);
    tube(sensors,polymer,[.257,-.252,.041*s],.033,.132);
    tube(sensors,silver,[.257,-.313,.041*s],.028,.012);
    tube(sensors,navy,[.257,-.32,.041*s],.019,.005);
  }
  for(const [i,paint] of [orange,black,yellow].entries()){
    const z=-.31+.018*(i-1);
    wire(sensors,paint,.007,[0,.49,z],[.122,.46,z-.025],[.278,.313,z-.045],[.257,.127,z]);
  }
  box(sensors,black,[.257,.11,-.31],[.037,.096,.065]);
  box(sensors,mask,[.257,-.106,-.31],[.016,.36,.121],.004);
  for(let i=0;i<11;i++){
    const z=-.36+i*.01;
    box(sensors,copper,[.266,-.155,z],[.003,.239,.004]);
    box(sensors,copper,[.266,i%2?-.036:-.275,z],[.003,.005,.009]);
  }
  for(let k=0;k<3;k++){
    tube(sensors,gold,[.274,.043,-.334+.024*k],.008,.021,"x");
    box(sensors,steel,[.273,.009,-.334+.024*k],[.012,.026,.017]);
  }
  for(const s of [-1,1]) tube(sensors,steel,[.267,.053,-.31+s*.05],.007,.006,"x");
  const all = [...floats,body,lid,board,optics,sensors];
  all.forEach(batch);
  return {all, floats,body,lid,board,optics,sensors};
}
