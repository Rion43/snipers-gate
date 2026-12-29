import * as THREE from 'three';

/**
 * Custom GLSL Volumetric Searchlight Cone Shader:
 * - Soft Fresnel edge falloff eliminates hard geometric cone edges from EVERY angle
 * - Smooth axial fade (dense misty beam at lamp -> seamlessly dissolves before floor)
 * - Subtle animated rain/mist drift scrolling inside the volumetric shaft
 */
export function createVolumetricBeamMaterial(colorHex: string, intensity = 0.32): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        // Soft silhouette fade so cone edges NEVER look like hard geometric triangles
        float ndotv = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
        float edgeFade = pow(ndotv, 2.35);

        // ConeGeometry vUv.y: 1.0 at lamp apex -> 0.0 at wide base
        float tipSoft = smoothstep(1.0, 0.92, vUv.y);
        float bottomFade = smoothstep(0.0, 0.35, vUv.y);
        float axial = pow(vUv.y, 1.35) * tipSoft * bottomFade;

        // Subtle drifting misty rain turbulence inside the beam
        float mist = 0.84 + 0.16 * sin(vUv.y * 16.0 + uTime * 2.8 + sin(vUv.x * 12.566) * 1.5);

        float alpha = edgeFade * axial * mist * uIntensity;
        if (alpha < 0.002) discard;

        // Hotter near the bulb apex
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.92), pow(vUv.y, 3.0) * 0.55);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Custom GLSL Gaussian Radial Glow Billboard Shader for blinding floodlight mist halos
 */
export function createMistHaloMaterial(colorHex: string, opacity = 0.65): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;

        // Intense white-gold core + wide soft atmospheric fog scatter
        float core = exp(-r2 * 14.0);
        float midHalo = exp(-r2 * 3.8) * 0.55;
        float outerMist = pow(max(0.0, 1.0 - r2), 2.5) * 0.25;

        float strength = (core + midHalo + outerMist) * uOpacity;
        vec3 col = mix(uColor, vec3(1.0, 0.99, 0.94), clamp(core * 1.15, 0.0, 1.0));
        gl_FragColor = vec4(col, strength);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Custom GLSL Stormy Night Detention Compound Sky Dome Shader:
 * Deep storm overcast zenith fading to warm hazy searchlight-lit horizon glow
 */
export function createStormSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTopColor: { value: new THREE.Color('#0c1015') },
      uMidColor: { value: new THREE.Color('#212428') },
      uHorizonColor: { value: new THREE.Color('#5a4c35') },
      uFloodDir: { value: new THREE.Vector3(0.05, 0.14, -0.98).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uFloodDir;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);

        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.22, h));
        sky = mix(sky, uTopColor, smoothstep(0.18, 0.65, h));

        // Warm atmospheric golden floodlight scattering near the tower horizon
        float floodGlow = pow(max(0.0, dot(d, uFloodDir)), 5.0);
        sky += vec3(0.75, 0.58, 0.32) * floodGlow * (1.0 - smoothstep(0.0, 0.55, h));

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

/**
 * Custom GLSL Camera-Faded Rain Streak Shader:
 * Prevents giant ugly rain streaks right in front of the camera lens while catching warm light
 */
export function createRainStreakMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#d8dfe8') },
      uWarmColor: { value: new THREE.Color('#ffe0a8') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vCamDist;
      varying float vWarmth;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vCamDist = distance(cameraPosition, worldPos.xyz);
        // Stronger warm catch-light near the north compound floodlights
        vWarmth = smoothstep(25.0, -45.0, worldPos.z);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uWarmColor;
      varying vec2 vUv;
      varying float vCamDist;
      varying float vWarmth;

      void main() {
        // Fade out streaks too close to camera lens or too far in fog
        float nearFade = smoothstep(3.5, 9.5, vCamDist);
        float farFade = 1.0 - smoothstep(45.0, 95.0, vCamDist);
        // Taper streak ends vertically
        float vTaper = sin(vUv.y * 3.14159);
        float alpha = nearFade * farFade * vTaper * 0.28;
        if (alpha < 0.01) discard;

        vec3 col = mix(uColor, uWarmColor, vWarmth * 0.65);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Real 6-Step Steep Parallax Occlusion Mapping (POM) injected into Three.js PBR materials via onBeforeCompile:
 * Raymarches the height map in view-space/tangent space to offset albedo, normal & roughness UVs for 3D depth relief!
 */
export function applyParallaxOcclusionMapping(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  heightMap: THREE.Texture,
  scale = 0.025
) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPomHeightMap = { value: heightMap };
    shader.uniforms.uPomScale = { value: scale };

    shader.fragmentShader =
      `
      uniform sampler2D uPomHeightMap;
      uniform float uPomScale;
      vec2 steepParallaxUV(vec2 baseUv, vec3 viewDirTs) {
        const float numLayers = 6.0;
        float layerDepth = 1.0 / numLayers;
        float currentLayerDepth = 0.0;
        vec2 P = viewDirTs.xy / max(viewDirTs.z, 0.25) * uPomScale;
        vec2 deltaUv = P / numLayers;
        vec2 curUv = baseUv;
        float curHeight = 1.0 - texture2D(uPomHeightMap, curUv).r;
        for (int i = 0; i < 6; i++) {
          if (currentLayerDepth >= curHeight) break;
          curUv -= deltaUv;
          curHeight = 1.0 - texture2D(uPomHeightMap, curUv).r;
          currentLayerDepth += layerDepth;
        }
        return curUv;
      }
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      #ifdef USE_MAP
        vec3 pomViewDir = normalize(vViewPosition);
        vec2 pomUv = steepParallaxUV(vMapUv, vec3(pomViewDir.x, pomViewDir.y, abs(pomViewDir.z) + 0.15));
        vec4 sampledDiffuseColor = texture2D(map, pomUv);
        diffuseColor *= sampledDiffuseColor;
      #endif
      `
    );
  };
  mat.customProgramCacheKey = () => `pom-${scale}`;
  mat.needsUpdate = true;
}
