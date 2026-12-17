import { useEffect, useRef } from "react";
import * as THREE from "three";

export type WeatherScene = "aurora" | "rain" | "snow" | "godrays";

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const AURORA_FRAGMENT = `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uDark;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec2 uv = vUv;
    float pointerDist = length(uv - uPointer);
    float hemLift = exp(-pointerDist * 3.5) * 0.14;

    float wave1 = noise(vec2(uv.x * 2.6 + uTime * 0.12, uTime * 0.08));
    float wave2 = noise(vec2(uv.x * 5.2 - uTime * 0.16, uTime * 0.11 + 4.2));
    float curtain = smoothstep(0.18, 0.92, uv.y + (wave1 * 0.22 + wave2 * 0.1) + hemLift);
    float band = exp(-pow((uv.y - (0.64 + wave1 * 0.16 + hemLift * 0.6)) * 3.8, 2.0));
    float band2 = exp(-pow((uv.y - (0.76 + wave2 * 0.12)) * 4.5, 2.0));

    vec3 darkColA = vec3(0.09, 0.42, 0.39);
    vec3 darkColB = vec3(0.36, 0.62, 0.24);
    vec3 darkColC = vec3(0.16, 0.28, 0.56);

    vec3 lightColA = vec3(0.24, 0.54, 0.74);
    vec3 lightColB = vec3(0.38, 0.66, 0.54);
    vec3 lightColC = vec3(0.86, 0.68, 0.42);

    vec3 c1 = mix(lightColA, darkColA, uDark);
    vec3 c2 = mix(lightColB, darkColB, uDark);
    vec3 c3 = mix(lightColC, darkColC, uDark);

    vec3 col = c1 * band * (0.6 + 0.5 * wave1) + c2 * band2 * 0.55 + c3 * band * wave2 * 0.5;
    float alpha = (band * 0.52 + band2 * 0.32) * curtain * (0.45 + 0.55 * uDark);
    alpha *= smoothstep(0.05, 0.45, uv.y);

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.65));
  }
`;

const GODRAYS_FRAGMENT = `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uDark;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(41.1, 289.7))) * 43758.5453);
  }

  void main() {
    vec2 uv = vUv;
    vec2 origin = vec2(0.86 + (uPointer.x - 0.5) * 0.08, 1.08);
    vec2 dir = uv - origin;
    float angle = atan(dir.y, dir.x);
    float dist = length(dir);

    float ray1 = sin(angle * 16.0 + uTime * 0.35) * 0.5 + 0.5;
    float ray2 = sin(angle * 29.0 - uTime * 0.22) * 0.5 + 0.5;
    float beams = pow(ray1 * 0.6 + ray2 * 0.4, 2.4);

    float falloff = exp(-dist * 1.45) * smoothstep(0.0, 0.45, uv.y);
    float intensity = beams * falloff;

    // Subtle floating dust motes
    vec2 grid = floor(uv * vec2(42.0, 26.0));
    vec2 cell = fract(uv * vec2(42.0, 26.0));
    float h = hash(grid);
    float mote = 0.0;
    if (h > 0.92) {
      vec2 pos = vec2(0.5 + 0.3 * sin(uTime * 0.6 + h * 40.0), 0.5 + 0.3 * cos(uTime * 0.5 + h * 25.0));
      float d = length(cell - pos);
      mote = smoothstep(0.14, 0.02, d) * (0.4 + 0.6 * sin(uTime * 2.0 + h * 50.0)) * falloff;
    }

    vec3 col = mix(vec3(0.98, 0.78, 0.36), vec3(0.74, 0.92, 0.98), uDark);
    float alpha = (intensity * (0.42 + 0.14 * uDark)) + mote * 0.45;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.65));
  }
`;

export function HeroAtmosphere({
  scene,
  theme,
}: {
  scene: WeatherScene;
  theme: "dark" | "light";
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5, clientX: -999, clientY: -999 });
  const visibleRef = useRef(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const obs = new IntersectionObserver(
      (entries) => {
        visibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 },
    );
    obs.observe(el);

    const onMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      pointerRef.current = {
        x: (e.clientX - rect.left) / Math.max(1, rect.width),
        y: 1 - (e.clientY - rect.top) / Math.max(1, rect.height),
        clientX: e.clientX - rect.left,
        clientY: e.clientY - rect.top,
      };
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      obs.disconnect();
      window.removeEventListener("mousemove", onMove);
    };
  }, []);

  // Three.js WebGL Shader Effect (Aurora & God Rays)
  useEffect(() => {
    if (scene !== "aurora" && scene !== "godrays") return;
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.innerHTML = "";
    container.appendChild(renderer.domElement); 

    const threeScene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const uniforms = {
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uDark: { value: theme === "dark" ? 1.0 : 0.0 },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: scene === "aurora" ? AURORA_FRAGMENT : GODRAYS_FRAGMENT,
      uniforms,
      transparent: true,
      depthWrite: false,
    });

    const geometry = new THREE.PlaneGeometry(2, 2);
    const mesh = new THREE.Mesh(geometry, material);
    threeScene.add(mesh);

    const onResize = () => {
      if (!container) return;
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", onResize);

    let raf = 0;
    const start = performance.now();
    const targetPointer = new THREE.Vector2(0.5, 0.5);

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visibleRef.current) return;

      uniforms.uTime.value = prefersReduced ? 1.0 : (now - start) * 0.001;
      targetPointer.set(pointerRef.current.x, pointerRef.current.y);
      uniforms.uPointer.value.lerp(targetPointer, 0.06);
      uniforms.uDark.value = theme === "dark" ? 1.0 : 0.0;
      renderer.render(threeScene, camera);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scene, theme]);

  // Interactive Canvas 2D Physics (Rain + Cursor Umbrella/Water Ripple & Snow + Snowdrift/Wind)
  useEffect(() => {
    if (scene !== "rain" && scene !== "snow") return;
    const container = containerRef.current;
    if (!container) return;

    const canvas = document.createElement("canvas");
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    container.innerHTML = "";
    container.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isMobile = window.innerWidth < 768;
    const resize = () => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const count = scene === "rain" ? (isMobile ? 45 : 95) : isMobile ? 40 : 80;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      len:
        scene === "rain" ? 12 + Math.random() * 16 : 1.8 + Math.random() * 2.6,
      vx: scene === "rain" ? -1.4 : (Math.random() - 0.5) * 0.7,
      vy: scene === "rain" ? 10 + Math.random() * 7 : 0.8 + Math.random() * 1.4,
      alpha: 0.14 + Math.random() * 0.25,
    }));

    const bins = 64;
    const heights = new Float32Array(bins);
    const vels = new Float32Array(bins);

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visibleRef.current) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const mx = pointerRef.current.clientX;
      const my = pointerRef.current.clientY;
      const isDark = theme === "dark";

      for (const p of particles) {
        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);

        if (scene === "rain" && dist < 72 && dy < 10) {
          p.x += (dx / (dist || 1)) * 5.5;
          p.y -= 1.5;
        } else if (scene === "snow" && dist < 90) {
          const force = (1 - dist / 90) * 2.4;
          p.x += (dx / (dist || 1)) * force;
          p.y += (dy / (dist || 1)) * force * 0.6;
        }

        if (scene === "rain") {
          ctx.strokeStyle = isDark
            ? `rgba(250, 250, 250, ${p.alpha})`
            : `rgba(24, 64, 95, ${p.alpha * 1.2})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 1.6, p.y + p.len);
          ctx.stroke();
        } else {
          ctx.fillStyle = isDark
            ? `rgba(250, 250, 250, ${p.alpha * 1.4})`
            : `rgba(115, 115, 115, ${p.alpha * 1.3})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.len, 0, Math.PI * 2);
          ctx.fill();
        }

        p.x += p.vx;
        p.y += p.vy;

        if (p.y > h - 10) {
          const bin = Math.max(
            0,
            Math.min(bins - 1, Math.floor((p.x / w) * bins)),
          );
          if (scene === "rain") {
            vels[bin] += 1.4;
          } else {
            heights[bin] = Math.min(26, heights[bin] + 0.25);
          }
          p.y = -15;
          p.x = Math.random() * w;
        }
        if (p.x < -15) p.x = w + 15;
        if (p.x > w + 15) p.x = -15;
      }

      if (scene === "rain") {
        for (let i = 0; i < bins; i++) {
          const left = i > 0 ? heights[i - 1] : heights[i];
          const right = i < bins - 1 ? heights[i + 1] : heights[i];
          vels[i] +=
            ((left + right) * 0.5 - heights[i]) * 0.18 - heights[i] * 0.04;
          vels[i] *= 0.92;
        }
        for (let i = 0; i < bins; i++) heights[i] += vels[i];
      } else {
        for (let i = 1; i < bins - 1; i++) {
          heights[i] =
            heights[i] * 0.96 + (heights[i - 1] + heights[i + 1]) * 0.02;
        }
      }

      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i < bins; i++) {
        const bx = (i / (bins - 1)) * w;
        const by = h - (scene === "rain" ? 6 + heights[i] : heights[i]);
        ctx.lineTo(bx, by);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = isDark
        ? scene === "rain"
          ? "rgba(24, 64, 95, 0.25)"
          : "rgba(250, 250, 250, 0.08)"
        : scene === "rain"
          ? "rgba(24, 64, 95, 0.12)"
          : "rgba(115, 115, 115, 0.12)";
      ctx.fill();
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf); 
      window.removeEventListener("resize", resize);
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [scene, theme]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
}
