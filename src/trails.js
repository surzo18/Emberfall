import * as T from 'three';
import { random } from './surfaces.js';

// One draw for the slipstream, board-edge spray and impact plumes. Each seed
// describes one camera-space quad. Animating by distance keeps particles in
// place during pause and avoids jumps in phase when entering or leaving boost.
export function createTrails(scene, camera) {
  const rand = random(52197);
  const seeds = [];
  for (const [family, count] of [
    [0, 62],
    [1, 84],
    [2, 54],
    [3, 70],
  ]) {
    for (let i = 0; i < count; ++i) {
      seeds.push((i & 1 ? -1 : 1) * (family + 1), rand(), rand(), rand());
    }
  }
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  geometry.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(seeds), 4));
  geometry.instanceCount = seeds.length / 4;

  const flow = new T.Vector4(),
    edge = new T.Vector4(),
    impact = new T.Vector4();
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { flow: { value: flow }, edge: { value: edge }, impact: { value: impact } },
    vertexShader: `
      attribute vec4 seed;
      uniform vec4 flow;   // distance, speed intensity, boost, aspect
      uniform vec4 edge;   // lateral cut, brake, ground contact, intensity
      uniform vec4 impact; // seconds since landing, seconds since collision, compression, time
      varying vec2 coord;
      varying vec4 pigment;
      varying float mist;
      void main(){
        float side = sign(seed.x);
        float kind = abs(seed.x);
        float a = seed.y, b = seed.z, c = seed.w;
        coord = position.xy;
        vec2 center, velocity, size;
        vec3 color;
        float opacity;
        mist = 0.;
        if(kind < 1.5){
          float age = fract(a + flow.x*(.072+.035*c));
          float d = .51 + .64*age;
          vec2 vanish = vec2(-.085*edge.x,.075);
          velocity = vec2(side,1.75*b-.86) - vanish;
          center = vanish + velocity*d;
          float energy = max(flow.y,flow.z*.86);
          float extent = (.032 + .135*c*c) * (.5+energy) * d;
          size = vec2(extent, .0013+.0024*c);
          color = mix(vec3(1.,.79,.57),vec3(.64,.99,1.),flow.z);
          opacity = (.12+.38*c) * energy*energy * smoothstep(.02,.62,age)*(1.-smoothstep(.85,1.,age));
        }else{
          bool burst = kind > 2.5;
          bool crash = kind > 3.5;
          float age = burst ?
            clamp(((crash ? impact.y : impact.x)-a*.07)/(.36+.24*b),0.,1.):
            fract(a+flow.x*(.044+.031*c)+impact.w*.56);
          float cut = clamp(-edge.x*side,0.,1.);
          float force = burst ? (crash?1.:.77+.22*impact.z) :
            min(1.,.8*cut+.17*abs(edge.x)+edge.y*.94)*edge.z;
          float lift = (.4+1.15*b) * (crash?1.82:1.) * (burst?1.:.84);
          float drift = .22+.46*c;
          center = vec2(side*(.33+.36*b+drift*age),-.985+.125*c+lift*age-.67*age*age);
          velocity = vec2(side*drift,lift-1.34*age);
          float fade = smoothstep(0.,.19,age)*(1.-smoothstep(.42,1.,age));
          opacity = fade*force;
          if(c<.38){
            // Fine ash blooms soften as they rise.
            mist = 1.;
            size = vec2(.09+.26*age)*(.7+.6*b);
            color = mix(vec3(.39,.31,.32),vec3(1.,.65,.36),crash?.8:.24);
            opacity *= .17;
          }else if(c<.69){
            size = vec2(.004+.008*b,.002+.006*a);
            color = vec3(.16,.11,.13);
            opacity *= .82;
          }else{
            size = vec2(.014+.034*a*a,.0025+.002*c);
            color = mix(vec3(1.,.31,.048),vec3(1.,.94,.53),b*b);
            opacity *= .94;
          }
        }
        // Keep the visual corridor down the middle unobstructed. Retain
        // depth testing at ~0.82m so the gloves stay in front of the spray.
        opacity *= edge.w*smoothstep(.33,.56,abs(center.x));
        pigment=vec4(color,opacity);
        vec2 axis = normalize(velocity*vec2(flow.w,1.));
        vec2 offset = axis*(coord.x*size.x) + vec2(-axis.y,axis.x)*(coord.y*size.y);
        gl_Position = vec4(center + offset/vec2(flow.w,1.),.89,1.);
        if(opacity<.002) gl_Position=vec4(3.,3.,1.,1.);
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      varying vec4 pigment;
      varying float mist;
      void main(){
        float f=max(0.,1.-dot(coord,coord));
        float a=mix(f,f*f*f,mist);
        gl_FragColor=vec4(pigment.rgb,pigment.a*a);
      }
    `,
  });
  const trails = new T.Mesh(geometry, material);
  trails.frustumCulled = false;
  trails.renderOrder = 20;
  trails.visible = false;
  scene.add(trails);
  let lastTime = -1,
    lastHit = 0,
    crash = -10;
  return function update(t, p) {
    trails.visible = p.status === 'ride';
    if (!trails.visible) return;
    if (p.elapsed < lastTime) {
      crash = -10;
      lastHit = 0;
    }
    if (p.hit > lastHit) crash = p.elapsed;
    lastTime = p.elapsed;
    lastHit = p.hit;
    flow.set(p.s, T.MathUtils.smoothstep(p.speed, 23, 45), p.boost, camera.aspect);
    edge.set(
      p.lean * 0.6 + p.vx * 0.028,
      p.brake ?? 0,
      1 - T.MathUtils.smoothstep(p.air, 0, 0.32),
      p.stable ? 0.22 : 1,
    );
    impact.set(p.elapsed - (p.touchdown ?? -10), p.elapsed - crash, p.compress ?? 0, t);
  };
}
