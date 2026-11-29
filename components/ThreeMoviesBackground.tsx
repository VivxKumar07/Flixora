import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useBrand } from './BrandContext';
import { useDevice } from '../hooks/useDevice';
import { FluidThemeType } from '../types';

const THEME_PALETTES: Record<
  FluidThemeType,
  { bg: string; c0: THREE.Color; c1: THREE.Color; c2: THREE.Color; c3: THREE.Color }
> = {
  Default: {
    bg: '#080412',
    c0: new THREE.Color(0.03, 0.015, 0.07),
    c1: new THREE.Color(0.24, 0.08, 0.48),
    c2: new THREE.Color(0.54, 0.36, 0.96),
    c3: new THREE.Color(0.85, 0.45, 1.0),
  },
  Blue: {
    bg: '#030816',
    c0: new THREE.Color(0.01, 0.03, 0.09),
    c1: new THREE.Color(0.05, 0.18, 0.52),
    c2: new THREE.Color(0.16, 0.45, 0.96),
    c3: new THREE.Color(0.45, 0.78, 1.0),
  },
  Teal: {
    bg: '#031214',
    c0: new THREE.Color(0.01, 0.06, 0.07),
    c1: new THREE.Color(0.04, 0.32, 0.34),
    c2: new THREE.Color(0.08, 0.65, 0.65),
    c3: new THREE.Color(0.45, 0.95, 0.92),
  },
  Green: {
    bg: '#04120b',
    c0: new THREE.Color(0.015, 0.07, 0.04),
    c1: new THREE.Color(0.08, 0.35, 0.14),
    c2: new THREE.Color(0.22, 0.68, 0.24),
    c3: new THREE.Color(0.55, 0.96, 0.45),
  },
  Mocha: {
    bg: '#120a04',
    c0: new THREE.Color(0.07, 0.035, 0.015),
    c1: new THREE.Color(0.32, 0.16, 0.06),
    c2: new THREE.Color(0.58, 0.32, 0.14),
    c3: new THREE.Color(0.92, 0.68, 0.44),
  },
  Forest: {
    bg: '#041006',
    c0: new THREE.Color(0.015, 0.06, 0.025),
    c1: new THREE.Color(0.08, 0.28, 0.10),
    c2: new THREE.Color(0.18, 0.52, 0.22),
    c3: new THREE.Color(0.52, 0.85, 0.48),
  },
  Red: {
    bg: '#140305',
    c0: new THREE.Color(0.08, 0.01, 0.02),
    c1: new THREE.Color(0.38, 0.04, 0.08),
    c2: new THREE.Color(0.75, 0.12, 0.18),
    c3: new THREE.Color(1.0, 0.45, 0.45),
  },
  Pink: {
    bg: '#14040e',
    c0: new THREE.Color(0.08, 0.015, 0.05),
    c1: new THREE.Color(0.42, 0.06, 0.26),
    c2: new THREE.Color(0.82, 0.22, 0.56),
    c3: new THREE.Color(1.0, 0.58, 0.82),
  },
  Grape: {
    bg: '#0d0414',
    c0: new THREE.Color(0.05, 0.015, 0.08),
    c1: new THREE.Color(0.24, 0.06, 0.42),
    c2: new THREE.Color(0.50, 0.20, 0.78),
    c3: new THREE.Color(0.78, 0.48, 1.0),
  },
  Gray: {
    bg: '#0a0a0c',
    c0: new THREE.Color(0.04, 0.04, 0.05),
    c1: new THREE.Color(0.18, 0.18, 0.20),
    c2: new THREE.Color(0.36, 0.36, 0.40),
    c3: new THREE.Color(0.68, 0.68, 0.72),
  },
  Spark: {
    bg: '#080214',
    c0: new THREE.Color(0.03, 0.01, 0.08),
    c1: new THREE.Color(0.18, 0.06, 0.48),
    c2: new THREE.Color(0.12, 0.55, 0.92),
    c3: new THREE.Color(0.92, 0.18, 0.72),
  },
  Noir: {
    bg: '#050506',
    c0: new THREE.Color(0.02, 0.02, 0.025),
    c1: new THREE.Color(0.09, 0.09, 0.11),
    c2: new THREE.Color(0.18, 0.18, 0.22),
    c3: new THREE.Color(0.38, 0.38, 0.44),
  },
};

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}
`;

// 3D Simplex Noise Aurora Ribbon Shader with smooth wave masking & subtle mouse reaction
const fragmentShader = `
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uMouse;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

varying vec2 vUv;

vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 1.0 / 7.0;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

void main() {
  vec2 p = vUv;
  p.x *= uResolution.x / max(uResolution.y, 1.0);

  // Subtle interactive liquid distortion around pointer
  if (length(uMouse) > 1.0) {
    vec2 m = uMouse / uResolution;
    m.x *= uResolution.x / max(uResolution.y, 1.0);
    float d = distance(p, m);
    p -= (p - m) * smoothstep(0.5, 0.0, d) * 0.08;
  }

  float t = uTime * 0.16;

  // 3-stage domain warping with 3D simplex noise
  vec2 q = vec2(
    snoise(vec3(p * 1.45, t)),
    snoise(vec3(p * 1.45 + vec2(5.2, 1.3), t * 1.1))
  );

  vec2 r = vec2(
    snoise(vec3(p * 2.35 + q, t * 1.2)),
    snoise(vec3(p * 2.35 + q + vec2(8.3, 2.8), t * 1.3))
  );

  float f = (snoise(vec3(p * 1.5 + r, t * 1.45)) + 1.0) * 0.5;

  // Aurora color blending with theme interpolation
  vec3 baseColor = mix(uColor0, uColor1, smoothstep(0.0, 0.68, f));
  baseColor = mix(baseColor, uColor2, smoothstep(0.38, 0.88, f));
  baseColor = mix(baseColor, uColor3, smoothstep(0.52, 1.0, (q.x + 1.0) * 0.5));

  // Soft crest glow
  baseColor += uColor2 * smoothstep(0.68, 1.0, f) * 0.48;

  // Horizontal fluid wave silhouette
  float waveHeight = 0.28 + sin(p.x * 0.8 + t * 0.55) * 0.14;
  float bottomMask = smoothstep(waveHeight - 0.38, waveHeight + 0.42, vUv.y);
  float topMask = smoothstep(1.18, 0.68, vUv.y + sin(p.x * 1.15 - t) * 0.1);
  vec3 col = mix(uColor0, baseColor, bottomMask * topMask);

  // Subtle film grain to prevent gradient banding
  float grain = fract(sin(dot(gl_FragCoord.xy + uTime * 10.0, vec2(12.9898, 78.233))) * 43758.5453);
  col += (grain - 0.5) * 0.035;

  gl_FragColor = vec4(col, 1.0);
}
`;

const ThreeMoviesBackground: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);
  const { fluidTheme, experimentalEffects, reducedMotion, bgQuality } = useBrand();
  const { isMobile, isTV, isLowEnd } = useDevice();

  const targetPaletteRef = useRef(THEME_PALETTES[fluidTheme] || THEME_PALETTES.Default);
  const bgQualityRef = useRef(bgQuality);

  useEffect(() => {
    targetPaletteRef.current = THEME_PALETTES[fluidTheme] || THEME_PALETTES.Default;
  }, [fluidTheme]);

  useEffect(() => {
    bgQualityRef.current = bgQuality;
  }, [bgQuality]);

  const shouldUseStaticFallback =
    reducedMotion || ((isMobile || isTV || isLowEnd) && !experimentalEffects);

  useEffect(() => {
    if (shouldUseStaticFallback || !mountRef.current) return;

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 1;

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'low-power',
      alpha: false,
    });

    const setSize = () => {
      const q = bgQualityRef.current;
      const maxDpr = q === 'Performance' ? 0.75 : q === 'High' ? 1.5 : 1.0;
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
    };
    setSize();
    mountRef.current.appendChild(renderer.domElement);

    const geometry = new THREE.PlaneGeometry(2, 2);
    const initialPalette = targetPaletteRef.current;

    const uniforms = {
      uTime: { value: 0.0 },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uColor0: { value: initialPalette.c0.clone() },
      uColor1: { value: initialPalette.c1.clone() },
      uColor2: { value: initialPalette.c2.clone() },
      uColor3: { value: initialPalette.c3.clone() },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthWrite: false,
      depthTest: false,
    });

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const mouseTarget = new THREE.Vector2(0, 0);
    const onMouseMove = (e: MouseEvent) => {
      mouseTarget.x = e.clientX;
      mouseTarget.y = window.innerHeight - e.clientY;
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    let animationFrameId = 0;
    let lastFrameTime = 0;
    const clock = new THREE.Clock();

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);
      if (document.hidden) return;

      const q = bgQualityRef.current;
      const targetFps = q === 'Performance' ? 30 : q === 'High' ? 60 : 40;
      const fpsInterval = 1000 / targetFps;
      if (now - lastFrameTime < fpsInterval) return;
      lastFrameTime = now;

      uniforms.uMouse.value.x += (mouseTarget.x - uniforms.uMouse.value.x) * 0.05;
      uniforms.uMouse.value.y += (mouseTarget.y - uniforms.uMouse.value.y) * 0.05;
      uniforms.uTime.value = clock.getElapsedTime();

      const tp = targetPaletteRef.current;
      uniforms.uColor0.value.lerp(tp.c0, 0.04);
      uniforms.uColor1.value.lerp(tp.c1, 0.04);
      uniforms.uColor2.value.lerp(tp.c2, 0.04);
      uniforms.uColor3.value.lerp(tp.c3, 0.04);

      renderer.render(scene, camera);
    };

    animationFrameId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!mountRef.current) return;
      setSize();
      uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', onMouseMove);
      cancelAnimationFrame(animationFrameId);
      if (mountRef.current && renderer.domElement.parentNode === mountRef.current) {
        mountRef.current.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, [shouldUseStaticFallback]);

  const palette = THEME_PALETTES[fluidTheme] || THEME_PALETTES.Default;

  if (shouldUseStaticFallback) {
    return (
      <div
        className="fixed inset-0 w-full h-full z-[-1] pointer-events-none"
        style={{
          background: `radial-gradient(120% 80% at 50% 10%, #${palette.c1.getHexString()}66 0%, ${palette.bg} 70%)`,
        }}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full z-[-1] pointer-events-none overflow-hidden transition-colors duration-1000"
      style={{ backgroundColor: palette.bg }}
    />
  );
};

export default ThreeMoviesBackground;