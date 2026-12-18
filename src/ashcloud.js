import * as T from 'three';
import { center, elevation } from './course.js';
import { inside, mineOffset, lastLanding } from './routes.js';
import { random } from './surfaces.js';

// Bake a turbulent volume profile into a small, mipmapped density map.
// The shader samples both the near face and the thickness toward the light.
function ashMap(rand) {
  const size = 256;
  const field = Float32Array.from({ length: 65536 }, () => rand() - 0.5);
  const bytes = new Uint8Array(size * size);
  const noise = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    let u = x - i,
      v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const a = i & 255,
      b = (i + 1) & 255,
      c = (j & 255) << 8,
      d = ((j + 1) & 255) << 8;
    return (
      (field[a + c] * (1 - u) + field[b + c] * u) * (1 - v) + (field[a + d] * (1 - u) + field[b + d] * u) * v
    );
  };
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (2 * i + 1) / size - 1,
        y = (2 * j + 1) / size - 1;
      const u = x * 4 + 0.92 * noise(3.2 * y, x * 3);
      const v = y * 4 + 0.92 * noise(5 * x, y * 3);
      let h = 0.91 - x * x - y * y;
      for (let k = 1; k < 64; k *= 2) h += (noise(u * k, v * k) * 0.74) / k ** 0.83;
      bytes[i + j * size] =
        255 *
        T.MathUtils.smoothstep(h, -0.15, 1.15) *
        (1 - T.MathUtils.smoothstep(x * x + y * y, 0.64, 0.99));
    }
  const map = new T.DataTexture(bytes, size, size, T.RedFormat);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function createAshCloud(scene, M, level) {
  const rand = random(11937);
  const seeds = [];
  // Back-to-front layers over the avalanche, turbulent outriders and cinders.
  for (const [family, count] of [
    [0, 12],
    [1, 14],
    [2, 14],
    [3, 18],
    [4, 172],
    [5, 108],
  ]) {
    for (let i = 0; i < count; i++) seeds.push(family + (i + rand()) / count, rand(), rand(), rand());
  }
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  geo.instanceCount = seeds.length / 4;
  geo.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(seeds), 4));
  const wind = new T.Vector4();
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { wind: { value: wind }, density: { value: ashMap(rand) } },
    vertexShader: `
      attribute vec4 seed;
      uniform vec4 wind;
      varying vec2 uvAsh,lightDir;
      varying vec4 shade;
      varying float lateral;
      void main(){
        float family=floor(seed.x), x=2.*fract(seed.x)-1.;
        float a=seed.y,b=seed.z,c=seed.w,t=wind.x;
        bool outrider=(family==3.||family==5.);
        bool spark=family>=4.;
        float phase=fract(a+t*(.24+.17*b));
        float theta=6.283*a + t*(c-.5)*.8;
        float rot=cos(theta), tilt=sin(theta);
        float heat, opacity;
        vec2 halfSize;
        vec4 mv;
        if(outrider){
          // The fast dilute front runs past the denser ground-hugging flow.
          // Advect its outer curls along each side of the rider's field.
          float side=sign(x);
          float u=fract(a+t*(spark?1.35+.64*c:.61+.35*c));
          float d=2.8+10.*u;
          float width=1./projectionMatrix[0][0];
          float y=.82*(2.*b-1.)+.24*sin(u*5.+a*31.);
          mv=vec4(side*(.72+.35*c+.2*cos(u*5.+b))*width*d, y*d*.76,-d,1.);
          float rad=(1.5+1.4*abs(x)+u*2.)*min(1.,width);
          halfSize=spark?vec2(.007+.012*b,.05+c*.17):vec2(rad,rad*1.1);
          opacity=wind.z*smoothstep(.0,.23,u)*(1.-smoothstep(.74,1.,u));
          if(!spark)opacity*=.72;
          theta=atan(y,side*width)+1.5708;
          heat=.6+.4*c;
        }else{
          float row=2.-min(family,2.);
          float h=8.+row*11.+c*(6.+row*4.);
          float rad=(7.+5.*b+7.*row)*(1.+.13*sin(t*2.+15.*a));
          vec3 pos=vec3(x*(25.+14.*row)+2.*sin(t+a*24.),
            h+2.7*sin(t*1.34+23.*a), 5.+row*11.+a*4.+2.*cos(t*1.34+23.*a));
          if(spark)pos=vec3(x*16.+sin(10.*phase+c*23.), 7.+phase*(10.+20.*c), 3.-6.*phase);
          mv=modelViewMatrix*vec4(pos,1.);
          halfSize=spark?vec2(.04+.09*c,.10+.29*b):vec2(rad*1.1,rad);
          heat=1.-.33*row;
          opacity=wind.y*(spark?sin(phase*3.14159):.96);
          theta=.31*sin(phase*6.+a);
        }
        uvAsh=mat2(rot,tilt,-tilt,rot)*position.xy*.5+.5;
        lightDir=vec2(tilt,-rot)*.042;
        vec2 q=halfSize*position.xy;
        if(spark){
          q=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*q;
          uvAsh=uv;
        }
        mv.xy+=q;
        gl_Position=projectionMatrix*mv;
        lateral=outrider?gl_Position.x/max(.01,gl_Position.w):1.;
        shade=vec4(heat,opacity,position.y,spark?1.:0.);
        if(opacity<.003||mv.z>-.5)gl_Position=vec4(2.,2.,1.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D density;
      varying vec2 uvAsh,lightDir;
      varying vec4 shade;
      varying float lateral;
      void main(){
        float alpha=shade.y*smoothstep(.43,.86,abs(lateral));
        vec3 color;
        if(shade.w>.5){
          float r=length(uvAsh-.5)*2.;
          color=mix(vec3(1.,.92,.47),vec3(1.,.25,.04),r);
          alpha*=1.-smoothstep(.08,1.,r);
        }else{
          float face=texture2D(density,uvAsh).r;
          float shadow=texture2D(density,uvAsh+lightDir).r;
          float rim=clamp(.24+1.45*(face-shadow)-.21*face,0.,1.);
          float light=shade.x*clamp(.42-.58*shade.z+rim*.85,0.,1.);
          color=mix(vec3(.085,.062,.105),vec3(.39,.30,.34),rim);
          color+=light*light*vec3(.72,.19,.04);
          color+=light*rim*rim*vec3(.74,.37,.09);
          alpha*=smoothstep(.002,.34,face);
        }
        gl_FragColor=vec4(color,alpha);
      }`,
  });
  const cloud = new T.Mesh(geo, mat);
  cloud.frustumCulled = false;
  scene.add(cloud);
  return (t, p, camera) => {
    const gap = p.s - p.wave;
    const rear = p.rear || p.cause === 'wave' || (p.trick && !p.stable);
    const front = rear
      ? 0
      : Math.max(
          1 - T.MathUtils.smoothstep(gap, 6, 40),
          0.77 * T.MathUtils.smoothstep(p.s, lastLanding, lastLanding + 68),
        );
    cloud.visible = !p.training && p.status !== 'ready' && ((rear && gap < 180) || front > 0.01);
    if (!cloud.visible) return;
    const r = inside(p.wave);
    cloud.position.set(center(p.wave) + (r ? mineOffset(r, p.wave) : 0), elevation(p.wave), -p.wave);
    wind.set(t, rear ? 1 - T.MathUtils.smoothstep(gap, 90, 180) : 0, front * (p.stable ? 0.33 : 1), 0);
  };
}
