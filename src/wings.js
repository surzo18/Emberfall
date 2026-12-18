import * as T from 'three';

// The inner selvedge follows the wrist and forearm. The outer edge trails
// behind the arm, so each ram-air chamber can swell and flex in the wind.
export function createWing(camera, arm, side) {
  const geo = new T.PlaneGeometry(1, 1, 24, 28);
  const pos = geo.attributes.position,
    uv = geo.attributes.uv;
  pos.setUsage(T.DynamicDrawUsage);
  const uniforms = { bank: { value: 0 }, gust: { value: 0 } };
  const membrane = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      vertexShader: `
      varying vec2 panel;
      void main(){
        panel=uv;
        gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec2 panel;
      uniform float bank,gust;
      float line(float d,float w){
        float aa=max(.0004,.65*fwidth(d));
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      void main(){
        float u=panel.x,v=panel.y;
        vec3 carbon=vec3(.093,.093,.132);
        vec3 cream=vec3(1.,.876,.679);
        vec3 fabric=mix(vec3(.74,.136,.039),vec3(1.,.393,.082),1.-v);
        float slash=v+.28*u;
        fabric=mix(fabric,carbon,smoothstep(.438,.451,slash));
        fabric=mix(fabric,cream,line(slash-.40,.009));
        fabric=mix(fabric,carbon,line(slash-.36,.012));
        // Double racing chevron on a black panel.
        float logo=v+.12*abs(u-.28)*3.;
        float badge=clamp(line(logo-.47,.024)+line(logo-.54,.013),0.,1.);
        fabric=mix(fabric,cream,badge*line(u-.28,.11));
        float folds=u*8.+.5;
        float seam=abs(fract(folds)-.5);
        float air=sin(3.14159*seam);
        fabric*=.72+.29*air+.06*sin(gust+u*12.+v*11.);
        fabric*=1.-.33*line(seam,.035);
        float thread=line(seam-.064,.011)*smoothstep(.42,.52,fract(v*49.));
        fabric=mix(fabric,cream,.44*thread);
        // Reinforced leading edge and cyan navigation piping.
        fabric=mix(fabric,carbon,1.-smoothstep(.105,.114,u));
        fabric=mix(fabric,vec3(.26,.94,1.),line(u-.076,.012));
        fabric=mix(fabric,cream,line(u-.026,.006));
        fabric*=.93-.11*bank-.2*v;
        gl_FragColor=vec4(fabric,1.);
      }
    `,
    }),
  );
  membrane.frustumCulled = false;
  membrane.visible = false;
  camera.add(membrane);
  const edge = new T.Vector3();
  return function update(time, wings, bank, dive) {
    membrane.visible = wings > 0.01;
    if (!membrane.visible) return;
    const gust = time * 17 + side * 0.9;
    uniforms.bank.value = bank;
    uniforms.gust.value = gust;
    arm.updateMatrix();
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i);
      edge.set(17, -22 - 71 * u ** 2, 27 + 207 * u + 145 * u ** 4).applyMatrix4(arm.matrix);
      const pressure = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      const billow = 0.025 * pressure + 0.004 * Math.sin(Math.PI * u * 8) ** 2;
      const flutter = Math.sin(gust + u * 13 - v * 8) * (0.005 + 0.009 * dive * dive) * v * v;
      const out = wings * v * (0.5 + 0.62 * v ** 3);
      pos.setXYZ(
        i,
        edge.x + side * out * (0.39 + 0.12 * u),
        edge.y - out * (0.22 - 0.09 * u) + wings * (billow + flutter),
        edge.z + out * 0.092,
      );
    }
    pos.needsUpdate = true;
  };
}
