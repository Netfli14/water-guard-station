import * as T from "three";
import { softwareRenderer } from "./software";
import { makeHardware } from "./hardware";

export type ExhibitScene = {
  resize: (w: number, h: number) => void;
  draw: (progress: number, yaw: number, pitch: number) => void;
  dispose: () => void;
};

function smooth(from:number,to:number,x:number) {
  const t = T.MathUtils.clamp((x-from)/(to-from),0,1);
  return t*t*(3-2*t);
}
function blend(...values: number[]) {
  return (p:number) => {
    const i = Math.min(values.length-2,Math.floor(p));
    return T.MathUtils.lerp(values[i],values[i+1],smooth(.075,.925,p-i));
  };
}

// Studio strip lights reflected in the metal, compiled once by the renderer.
function studio() {
  const surface = document.createElement("canvas");
  surface.width = 512; surface.height = 256;
  const ctx = surface.getContext("2d")!;
  ctx.fillStyle="#0c1427"; ctx.fillRect(0,0,512,256);
  for (const [x,y,w,h,color] of [
    [0,0,512,55,"#a8bfd1"],[0,120,512,18,"#3b6ca4"],[20,65,166,42,"#e1f4ff"],
    [330,60,92,59,"#eef7ff"],[248,51,16,136,"#0867ff"],[120,154,150,23,"#1253c8"]
  ] as const) { ctx.fillStyle=color;ctx.fillRect(x,y,w,h); }
  const texture = new T.CanvasTexture(surface);
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function createScene(canvas: HTMLCanvasElement): ExhibitScene {
  const gl = canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
  const renderer = gl
    ? new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
    : softwareRenderer(canvas);
  if (renderer instanceof T.WebGLRenderer) {
    renderer.setClearColor(0,0);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
  }
  canvas.dataset.renderer = gl ? "webgl" : "software";
  const scene = new T.Scene();
  const environment = studio();
  scene.environment = environment;
  scene.environmentIntensity=1.15;
  const camera = new T.OrthographicCamera(-3,3,3,-3,.1,60);
  function light(color:number,intensity:number,x:number,y:number,z:number) {
    const source = new T.DirectionalLight(color,intensity);
    source.position.set(x,y,z); scene.add(source);
  }
  scene.add(new T.HemisphereLight(0xd3edff,0x25457f,.95));
  light(0xedf6ff,2.42,-4,6,4);
  light(0x1564ff,4.5,3,1,-4);
  light(0xaacbff,.85,4,2,4);
  const {all, body, floats, lid, optics, board, sensors} = makeHardware();
  scene.add(...all);
  const target = new T.Vector3(), origin = new T.Vector3(0,.17,0);
  const focus = new T.Vector3();
  const azimuth = blend(.585,-.36,.19,1.18,.58);
  const elevation = blend(.48,.24,1.16,.26,.72);
  let width = 1, height = 1;
  let timer = 0, lowResolution = false, lastFrame = 0;
  return {
    resize(w,h) {
      width = Math.max(1,w); height = Math.max(1,h);
      window.clearTimeout(timer);
      lowResolution = false;
      renderer.setPixelRatio(gl ? Math.min(1.8,devicePixelRatio,1400/Math.max(width,height)) : 1);
      renderer.setSize(width,height,false);
    },
    draw(p,yaw,pitch) {
      // Independent translation, hinge angle and camera track. The assembly
      // returns to the exact same seats at both ends, including reverse scroll.
      const open = smooth(.04,.48,p)*(1-smooth(3.38,3.96,p));
      const inspection = (i:number) => 1-smooth(.09,.49,Math.abs(p-i));
      const lens = inspection(1), chip = inspection(2), probes = inspection(3);
      const detail = lens + chip + probes;
      const wide = 1-detail;
      const s = open;
      for (const [i,pontoon] of floats.entries()) pontoon.position.set((i===0?-1:1)*(1.43+.26*s),-s*.98,0);
      body.position.set(0,-.54*s,-.985);
      lid.position.set(0,.59+1.33*s,-.985-.17*s);
      lid.rotation.x = .19*s;
      board.position.set(0,.36+.55*s,-.975);
      optics.position.set(0,.605+.46*s,-.474+1.24*s);
      sensors.position.set(1.667+.54*s,0,-.95+.45*s);
      for (const group of all) {
        const showing = group===optics?lens:group===board?chip:group===sensors?probes:0;
        const k = 1-smooth(.14,.87,detail-showing);
        group.visible = k>.001;
        group.scale.setScalar(Math.max(k,.001));
      }
      target.copy(origin);
      target.y += open*.12;
      target.z -= open*.32;
      if (lens>0) target.lerp(focus.copy(optics.position).add(new T.Vector3(0,.017,.1)),lens);
      if (chip>0) target.lerp(focus.copy(board.position).add(new T.Vector3(0,.09,0)),chip);
      if (probes>0) target.lerp(focus.copy(sensors.position).add(new T.Vector3(.18,.08,0)),probes);
      const a = azimuth(p)+yaw;
      const e = elevation(p)+pitch;
      const overview = 5.36+open*1.31;
      // Leave extra room for the diagonal of the deck when manually turning.
      const margin=smooth(.1,.48,Math.abs(yaw));
      const span = (overview*wide + lens*.91 + chip*2.12 + probes*1.27)*(1+.11*margin);
      // As the camera approaches a part, recede the other layers in camera
      // space. Keep them in the frame until they have left the cutaway.
      if (detail > 0) {
        for (const group of all) {
          if (group === optics && lens || group === board && chip || group === sensors && probes) continue;
          const k = group.scale.x;
          group.position.sub(origin).multiplyScalar(span/overview).add(target);
          group.scale.setScalar(k*span/overview);
        }
      }
      const view = span/Math.min(width,height*1.1);
      camera.left = -view*width*.5; camera.right = -camera.left;
      camera.top = view*height*.5; camera.bottom = -camera.top;
      camera.position.set(Math.sin(a)*Math.cos(e), Math.sin(e), Math.cos(a)*Math.cos(e)).multiplyScalar(12).add(target);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      if (!gl) {
        const now = performance.now();
        if (!lowResolution && now-lastFrame < 160) {
          lowResolution = true;
          renderer.setPixelRatio(.75);
          renderer.setSize(width,height,false);
        }
        lastFrame = now;
        if (lowResolution) {
          window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            lowResolution = false;
            renderer.setPixelRatio(1);
            renderer.setSize(width,height,false);
            renderer.render(scene,camera);
          },155);
        }
      }
      renderer.render(scene,camera);
    },
    dispose() {
      window.clearTimeout(timer);
      const materials = new Set<T.MeshStandardMaterial>(), maps = new Set<T.Texture>();
      scene.traverse(node => {
        if (!(node instanceof T.Mesh)) return;
        node.geometry.dispose(); materials.add(node.material);
      });
      materials.forEach(m => { if (m.map) maps.add(m.map); m.dispose(); });
      maps.forEach(m => m.dispose());
      environment.dispose();
      renderer.dispose();
    }
  };
}
