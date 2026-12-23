import * as T from "three";

type MapData = { bytes: Uint8ClampedArray; tw: number; th: number; repeatX: number; repeatY: number };

// A small orthographic depth buffer for browsers without WebGL2. It consumes
// the same triangles, poses and decals as the GPU, never a second animation.
export function softwareRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d",{alpha:true});
  if (!ctx) throw new Error("No canvas context");
  let output: ImageData;
  let depth: Float32Array;
  let width=0,height=0;
  const maps = new Map<T.Texture,MapData>();
  const projection = new T.Matrix4(), modelView = new T.Matrix4(), normal = new T.Matrix3();
  const point = new T.Vector3(), direction = new T.Vector3();
  const base = new T.Color();
  const red = new Float32Array(3), green = new Float32Array(3), blue = new Float32Array(3);
  const x = new Float32Array(3), y = new Float32Array(3), z = new Float32Array(3);

  function raster(mesh: T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>, camera: T.OrthographicCamera) {
    const {geometry,material} = mesh;
    const {position,normal:n,uv} = geometry.attributes;
    modelView.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld);
    projection.multiplyMatrices(camera.projectionMatrix,modelView);
    normal.getNormalMatrix(modelView);
    base.copy(material.color).convertLinearToSRGB();
    const metal=material.metalness;
    let map: MapData | undefined;
    if (material.map) {
      const tex = material.map;
      if (!maps.has(tex)) {
        const src=tex.image as HTMLCanvasElement;
        const image=src.getContext("2d")!.getImageData(0,0,src.width,src.height);
        maps.set(tex,{bytes:image.data,tw:image.width,th:image.height,repeatX:tex.repeat.x,repeatY:tex.repeat.y});
      }
      map=maps.get(tex);
    }
    const pixels=output.data;
    for(let i=0;i<position.count;i+=3) {
      for(let j=0;j<3;j++) {
        point.fromBufferAttribute(position,i+j).applyMatrix4(projection);
        x[j]=(point.x+1)*width*.5; y[j]=(1-point.y)*height*.5; z[j]=point.z;
      }
      const dx=x[1]-x[0],dy=y[1]-y[0],ex=x[2]-x[0],ey=y[2]-y[0];
      const area=dx*ey-ex*dy;
      if(area>=-.01) continue;
      const left=Math.max(0, Math.floor(Math.min(x[0],x[1],x[2])));
      const right=Math.min(width-1, Math.ceil(Math.max(x[0],x[1],x[2])));
      const top=Math.max(0, Math.floor(Math.min(y[0],y[1],y[2])));
      const bottom=Math.min(height-1, Math.ceil(Math.max(y[0],y[1],y[2])));
      if(right<left||bottom<top) continue;
      for(let j=0;j<3;j++) {
        direction.fromBufferAttribute(n,i+j).applyNormalMatrix(normal);
        const {x:nx,y:ny,z:nz}=direction;
        const light=.44+.56*Math.max(0,-.42*nx+.79*ny+.45*nz);
        const rim=Math.max(0,.82*nx+.42*ny-.32*nz);
        const spec=(.22+metal*.85)*Math.pow(Math.max(0, -.27*nx+.55*ny+.79*nz),18);
        const reflect=(.07+metal*.3)*Math.pow(1-Math.min(1,Math.abs(nz)),2);
        red[j]=base.r*light*245+spec*225+reflect*80;
        green[j]=base.g*light*252+spec*241+rim*52+reflect*130;
        blue[j]=base.b*light*262+spec*255+rim*146+reflect*255;
      }
      const inv=1/area;
      for(let row=top;row<=bottom;row++) {
        const py=row+.5-y[0];
        let b=((left+.5-x[0])*ey-py*ex)*inv;
        let c=(dx*py-dy*(left+.5-x[0]))*inv;
        for(let col=left;col<=right;col++,b+=ey*inv,c-=dy*inv) {
          const a=1-b-c;
          if(a<0||b<0||c<0)continue;
          const pixel=row*width+col;
          const d=a*z[0]+b*z[1]+c*z[2];
          if(depth[pixel]<=d)continue;
          let r=a*red[0]+b*red[1]+c*red[2];
          let g=a*green[0]+b*green[1]+c*green[2];
          let bl=a*blue[0]+b*blue[1]+c*blue[2];
          if(map) {
            const {bytes,tw,th,repeatX,repeatY}=map;
            const u=(a*uv.getX(i)+b*uv.getX(i+1)+c*uv.getX(i+2))*repeatX;
            const v=(1-(a*uv.getY(i)+b*uv.getY(i+1)+c*uv.getY(i+2)))*repeatY;
            const texel=4*(Math.floor((v-Math.floor(v))*th)*tw+Math.floor((u-Math.floor(u))*tw));
            if(bytes[texel+3]<96)continue;
            r*=bytes[texel]/255; g*=bytes[texel+1]/255; bl*=bytes[texel+2]/255;
          }
          depth[pixel]=d;
          const idx=pixel*4;
          pixels[idx]=r;pixels[idx+1]=g;pixels[idx+2]=bl;pixels[idx+3]=255;
        }
      }
    }
  }
  let resolution = 820;
  return {
    setPixelRatio(ratio:number) { resolution=ratio<1 ? 450 : 820; },
    setSize(w:number,h:number) {
      const scale=Math.min(1.75,resolution/Math.max(w,h));
      width=canvas.width=Math.max(1,Math.round(w*scale));
      height=canvas.height=Math.max(1,Math.round(h*scale));
      output=ctx.createImageData(width,height);
      depth=new Float32Array(width*height);
    },
    render(scene:T.Scene,camera:T.OrthographicCamera) {
      depth.fill(2);
      output.data.fill(0);
      camera.updateMatrixWorld();
      scene.updateMatrixWorld();
      scene.traverseVisible(node=>{ if(node instanceof T.Mesh) raster(node,camera); });
      ctx.putImageData(output,0,0);
    },
    dispose() { maps.clear(); }
  };
}
