// Fixed in the garment's local space so deposits stay attached during flips.
// Millimetres on gloves, metres on the board. Leave luminous details clear.
export function ashCoat(root, amount, unit) {
  const materials = new Set();
  root.traverse(({ material }) => {
    if (!material?.isMeshStandardMaterial || materials.has(material)) return;
    materials.add(material);
    material.customProgramCacheKey = () => 'ash-' + unit;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.deposit = amount;
      shader.vertexShader =
        'varying vec3 soot; varying float facing;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        soot = position * ${unit.toFixed(3)};
        facing = normal.y;`,
        );
      shader.fragmentShader =
        `
      varying vec3 soot;
      varying float facing;
      uniform float deposit;
      float grain(vec3 p) {
        p = fract(floor(p) * vec3(.1031,.11369,.13787));
        p += dot(p,p.yzx+19.19);
        return fract((p.x+p.y)*p.z);
      }
      ` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float dust = deposit * (.35+.65*max(facing,0.));
        float ashFlake = grain(soot*.049);
        float grit = grain(soot*.33);
        vec3 mineral = vec3(.48,.43,.42)*(.55+.55*ashFlake);
        float flecks = smoothstep(.83,1.,grit + .14*ashFlake);
        diffuseColor.rgb = mix(diffuseColor.rgb, mineral, dust*(.13+.55*flecks));`,
        );
    };
  });
}
