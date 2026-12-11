"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Post } from "@/lib/types";
import {
  formatEndedAgo,
  formatTimeRemaining,
  getVibeTheme,
} from "@/lib/vibes";
import type { VibeFilter } from "./VibeFilterBar";

interface BubbleCanvasProps {
  livePosts: Post[];
  pastPosts: Post[];
  selectedFilter: VibeFilter;
  nowMs: number;
  isLoadingPosts: boolean;
  onSelectLivePost: (post: Post) => void;
  onSparkClick: () => void;
}

interface PhysicsBody {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  targetR: number;
  sizeFactor: number;
  depth: number;
  scaleX: number;
  scaleY: number;
  dragging: boolean;
  moved: boolean;
  downX: number;
  downY: number;
  lastX: number;
  lastY: number;
}

const MAX_BUBBLES = 12;

const VERT_SRC = `
  attribute vec2 aPos;
  void main() {
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision highp float;

  uniform vec2 uRes;
  uniform float uTime;
  uniform vec2 uParallax;
  uniform int uCount;
  uniform float uDpr;

  uniform vec4 uBubbles[12];
  uniform vec2 uScales[12];
  uniform vec3 uColors[12];

  vec3 sampleScene(vec2 p) {
    vec2 uv = p / max(uRes, vec2(1.0));
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 asp = vec2(max(aspect, 1.0), max(1.0 / aspect, 1.0));

    vec3 base = mix(vec3(0.993, 0.988, 0.978), vec3(0.966, 0.958, 0.942), uv.y);

    vec2 par = uParallax * 0.035;
    float t = uTime * 0.22;

    vec2 c1 = vec2(0.18 + sin(t) * 0.05, 0.20 + cos(t * 0.8) * 0.04) - par;
    vec2 c2 = vec2(0.84 + cos(t * 0.9) * 0.05, 0.26 + sin(t * 0.7) * 0.05) - par;
    vec2 c3 = vec2(0.74 + sin(t * 0.7) * 0.06, 0.76 + cos(t * 0.9) * 0.05) - par;
    vec2 c4 = vec2(0.22 + cos(t * 0.6) * 0.05, 0.78 + sin(t) * 0.04) - par;
    vec2 c5 = vec2(0.50 + sin(t * 0.5) * 0.07, 0.48 + cos(t * 0.6) * 0.05) - par;

    float d1 = exp(-dot((uv - c1) * asp, (uv - c1) * asp) * 3.4);
    float d2 = exp(-dot((uv - c2) * asp, (uv - c2) * asp) * 3.8);
    float d3 = exp(-dot((uv - c3) * asp, (uv - c3) * asp) * 3.6);
    float d4 = exp(-dot((uv - c4) * asp, (uv - c4) * asp) * 3.8);
    float d5 = exp(-dot((uv - c5) * asp, (uv - c5) * asp) * 4.5);

    base = mix(base, vec3(1.00, 0.84, 0.67), d1 * 0.52);
    base = mix(base, vec3(0.66, 0.95, 0.82), d2 * 0.44);
    base = mix(base, vec3(0.72, 0.89, 1.00), d3 * 0.48);
    base = mix(base, vec3(0.89, 0.80, 1.00), d4 * 0.42);
    base = mix(base, vec3(1.00, 0.92, 0.82), d5 * 0.22);

    // Distant softly out-of-focus 24h ghost orbs distributed across viewport
    float gRad = min(uRes.x, uRes.y) * 0.065;
    vec2 g1 = uRes * vec2(0.16, 0.28) - uParallax * 12.0 * uDpr;
    vec2 g2 = uRes * vec2(0.84, 0.68) - uParallax * 12.0 * uDpr;
    vec2 g3 = uRes * vec2(0.24, 0.78) - uParallax * 12.0 * uDpr;
    vec2 g4 = uRes * vec2(0.76, 0.24) - uParallax * 12.0 * uDpr;

    float gh = 0.0;
    gh += (1.0 - smoothstep(gRad * 0.75, gRad * 1.15, length(p - g1))) * 0.40;
    gh += (1.0 - smoothstep(gRad * 0.80, gRad * 1.20, length(p - g2))) * 0.36;
    gh += (1.0 - smoothstep(gRad * 0.65, gRad * 1.05, length(p - g3))) * 0.32;
    gh += (1.0 - smoothstep(gRad * 0.70, gRad * 1.10, length(p - g4))) * 0.30;
    base = mix(base, vec3(0.91, 0.90, 0.88), clamp(gh, 0.0, 0.55));

    // Ambient silk light ribbons for vivid lens refraction
    float wave1 = exp(-pow((uv.y - (0.34 + 0.06 * sin(uv.x * 4.5 + t))) * 10.0, 2.0));
    float wave2 = exp(-pow((uv.y - (0.66 + 0.05 * cos(uv.x * 3.8 - t * 0.8))) * 11.0, 2.0));
    base += vec3(1.0, 0.96, 0.90) * wave1 * 0.12;
    base += vec3(0.90, 0.97, 1.0) * wave2 * 0.12;

    return clamp(base, 0.0, 1.0);
  }

  void main() {
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec3 col = sampleScene(p);

    // 1. Cast luminous tinted caustic shadows underneath all spheres
    for (int i = 0; i < 12; i++) {
      if (i >= uCount) break;
      vec2 center = uBubbles[i].xy;
      float r = uBubbles[i].z;
      vec3 tint = uColors[i];

      vec2 shOffset = vec2(r * 0.08, r * 0.28);
      float dSh = length((p - (center + shOffset)) / max(uScales[i], vec2(0.1)));

      float amb = exp(-pow(dSh / max(r * 0.92, 1.0), 2.0)) * 0.08;
      col -= vec3(amb * 0.85, amb * 0.88, amb * 0.95);

      float caustic = exp(-pow(dSh / max(r * 0.72, 1.0), 2.0)) * 0.22;
      col = mix(col, tint * 0.95 + vec3(0.18), caustic);
    }

    // 2. Render Chromatic Liquid Glass spheres
    for (int i = 0; i < 12; i++) {
      if (i >= uCount) break;
      vec2 center = uBubbles[i].xy;
      float r = uBubbles[i].z;
      vec2 sc = max(uScales[i], vec2(0.1));
      vec3 tint = uColors[i];

      vec2 q = (p - center) / (r * sc);
      float dist2 = dot(q, q);

      if (dist2 < 1.04) {
        float dist = sqrt(max(dist2, 0.0001));
        float aa = 1.0 - smoothstep(0.978, 1.004, dist);

        if (aa > 0.001) {
          float z = sqrt(max(0.0, 1.0 - min(dist2, 0.9999)));
          vec3 N = normalize(vec3(q.x, q.y, z));
          vec3 V = vec3(0.0, 0.0, 1.0);

          float edge = pow(1.0 - z, 1.65);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

          float bendMag = r * 0.44 * (0.18 + 1.18 * edge);
          vec2 refractDir = -N.xy;

          // RGB Chromatic Dispersion around curved glass rim
          float disp = r * 0.068 * (0.15 + 1.65 * edge);
          vec2 pR = p + refractDir * (bendMag - disp);
          vec2 pG = p + refractDir * bendMag;
          vec2 pB = p + refractDir * (bendMag + disp);

          vec3 bgR = 0.7 * sampleScene(pR) + 0.3 * sampleScene(pR + vec2(3.0, -3.0));
          vec3 bgG = 0.7 * sampleScene(pG) + 0.3 * sampleScene(pG + vec2(-3.0, 3.0));
          vec3 bgB = 0.7 * sampleScene(pB) + 0.3 * sampleScene(pB + vec2(3.0, 3.0));

          vec3 glassCol = vec3(bgR.r, bgG.g, bgB.b);

          float lum = dot(glassCol, vec3(0.299, 0.587, 0.114));
          glassCol = mix(vec3(lum), glassCol, 1.40);

          // Chromatic spectral edge prism
          float angle = atan(q.y, q.x);
          vec3 prism = 0.5 + 0.5 * cos(angle * 2.0 + vec3(0.0, 2.094, 4.188) + uTime * 0.35);
          float rimBand = smoothstep(0.76, 0.97, dist) * (1.0 - smoothstep(0.97, 1.01, dist));
          glassCol = mix(glassCol, prism, rimBand * 0.36);

          float wallTint = 0.28 * (0.20 + 0.95 * edge);
          glassCol = mix(glassCol, mix(vec3(1.0), tint, 0.76), clamp(wallTint, 0.0, 0.60));
          glassCol = mix(glassCol, vec3(1.0), (1.0 - edge) * 0.14);

          // Studio top-left specular + pinpoint + bottom-right internal caustic bounce
          vec3 L1 = normalize(vec3(-0.52, -0.64, 0.56));
          vec3 H1 = normalize(L1 + V);
          float specSharp = pow(max(dot(N, H1), 0.0), 42.0) * 0.90;
          float specBroad = pow(max(dot(N, H1), 0.0), 9.0) * 0.24;

          vec3 L2 = normalize(vec3(-0.74, -0.34, 0.58));
          vec3 H2 = normalize(L2 + V);
          float specPin = pow(max(dot(N, H2), 0.0), 95.0) * 0.68;

          vec3 L3 = normalize(vec3(0.55, 0.68, 0.48));
          float bounce = pow(max(dot(N, L3), 0.0), 4.5) * 0.38;
          glassCol += mix(tint, vec3(1.0), 0.45) * bounce;

          glassCol += vec3(1.0) * (fresnel * 0.64 + specSharp + specBroad + specPin);

          float innerBevel = smoothstep(0.88, 0.985, dist) * (1.0 - smoothstep(0.985, 1.0, dist));
          glassCol = mix(glassCol, vec3(1.0), innerBevel * 0.58);

          col = mix(col, clamp(glassCol, 0.0, 1.0), aa);
        }
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const GHOST_LABEL_COORDS = [
  { left: "16%", top: "28%" },
  { left: "84%", top: "68%" },
  { left: "24%", top: "78%" },
  { left: "76%", top: "24%" },
] as const;

const SEED_ANCHORS = [
  { rx: 0.62, ry: 0.34, vx: -0.95, vy: 0.72, depth: 1.0 },
  { rx: 0.24, ry: 0.44, vx: 1.05, vy: -0.78, depth: 0.74 },
  { rx: 0.76, ry: 0.68, vx: -1.15, vy: -0.84, depth: 0.94 },
  { rx: 0.32, ry: 0.78, vx: 0.88, vy: -0.68, depth: 0.58 },
  { rx: 0.5, ry: 0.22, vx: 0.92, vy: 0.82, depth: 0.84 },
  { rx: 0.18, ry: 0.24, vx: 0.85, vy: 0.75, depth: 0.68 },
] as const;

const CIRCLE_LIFESPAN_MIN = 120;

function computeResponsiveRadius(
  width: number,
  height: number,
  sizeFactor: number
): number {
  const minDim = Math.min(width, height);
  const base = Math.max(60, Math.min(100, minDim * 0.132));
  return Math.max(54, Math.min(136, Math.round(base * sizeFactor)));
}

/**
 * Computes bubble scale from people count (primary) + expiry urgency (secondary).
 * More people => noticeably bigger; less time remaining => swells for urgency.
 */
function sizeFactorForPost(post: Post, nowMs: number): number {
  const members = Math.max(1, post.member_count);
  const peopleScore = Math.min(1, Math.log2(members) / Math.log2(8));

  const remainingMs = Math.max(0, new Date(post.expires_at).getTime() - nowMs);
  const remainingMin = remainingMs / 60000;
  const urgencyRaw = Math.max(
    0,
    Math.min(1, 1 - remainingMin / CIRCLE_LIFESPAN_MIN)
  );
  const urgencyScore = Math.pow(urgencyRaw, 1.35);

  return 0.78 + peopleScore * 0.38 + urgencyScore * 0.2;
}

export function BubbleCanvas({
  livePosts,
  pastPosts,
  selectedFilter,
  nowMs,
  isLoadingPosts,
  onSelectLivePost,
  onSparkClick,
}: BubbleCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bodiesRef = useRef<Map<string, PhysicsBody>>(new Map());
  const labelNodesRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const postsRef = useRef<Post[]>([]);
  const parallaxRef = useRef({ x: 0, y: 0 });

  const [webglReady, setWebglReady] = useState(true);
  const [viewport, setViewport] = useState({ w: 1200, h: 800 });

  const visiblePosts = livePosts.slice(0, MAX_BUBBLES);
  postsRef.current = visiblePosts;

  // Synchronize physics bodies whenever visiblePosts or viewport changes
  useEffect(() => {
    const w = containerRef.current?.clientWidth || window.innerWidth;
    const h = containerRef.current?.clientHeight || window.innerHeight;
    setViewport({ w, h });

    const existing = bodiesRef.current;
    const nextIds = new Set(visiblePosts.map((p) => p.id));

    for (const id of Array.from(existing.keys())) {
      if (!nextIds.has(id)) {
        existing.delete(id);
      }
    }

    visiblePosts.forEach((post, idx) => {
      const sizeFactor = sizeFactorForPost(post, nowMs);
      const targetR = computeResponsiveRadius(w, h, sizeFactor);
      const depth = Math.max(0.55, Math.min(1.05, (sizeFactor - 0.5) / 0.85));
      const found = existing.get(post.id);
      if (found) {
        found.sizeFactor = sizeFactor;
        found.targetR = targetR;
        found.depth = depth;
        found.x = Math.max(targetR, Math.min(w - targetR, found.x));
        found.y = Math.max(targetR, Math.min(h - targetR, found.y));
      } else {
        const seed = SEED_ANCHORS[idx % SEED_ANCHORS.length];
        existing.set(post.id, {
          id: post.id,
          x: Math.max(targetR, Math.min(w - targetR, w * seed.rx)),
          y: Math.max(targetR, Math.min(h - targetR, h * seed.ry)),
          vx: seed.vx,
          vy: seed.vy,
          r: targetR,
          targetR,
          sizeFactor,
          depth,
          scaleX: 0.78,
          scaleY: 0.78,
          dragging: false,
          moved: false,
          downX: 0,
          downY: 0,
          lastX: 0,
          lastY: 0,
        });
      }
    });
  }, [visiblePosts, nowMs]);

  // Main WebGL + 60fps Kinetic Mood physics loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const gl = canvas.getContext("webgl", { alpha: false, antialias: true });
    let prog: WebGLProgram | null = null;
    let uRes: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uParallax: WebGLUniformLocation | null = null;
    let uCount: WebGLUniformLocation | null = null;
    let uDpr: WebGLUniformLocation | null = null;
    let uBubbles: (WebGLUniformLocation | null)[] = [];
    let uScales: (WebGLUniformLocation | null)[] = [];
    let uColors: (WebGLUniformLocation | null)[] = [];

    if (gl) {
      const compile = (type: number, src: string) => {
        const sh = gl.createShader(type);
        if (!sh) return null;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        return sh;
      };

      const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      prog = gl.createProgram();
      if (prog && vs && fs) {
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );
        const aPos = gl.getAttribLocation(prog, "aPos");
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        uRes = gl.getUniformLocation(prog, "uRes");
        uTime = gl.getUniformLocation(prog, "uTime");
        uParallax = gl.getUniformLocation(prog, "uParallax");
        uCount = gl.getUniformLocation(prog, "uCount");
        uDpr = gl.getUniformLocation(prog, "uDpr");
        uBubbles = Array.from({ length: MAX_BUBBLES }, (_, i) =>
          gl.getUniformLocation(prog!, `uBubbles[${i}]`)
        );
        uScales = Array.from({ length: MAX_BUBBLES }, (_, i) =>
          gl.getUniformLocation(prog!, `uScales[${i}]`)
        );
        uColors = Array.from({ length: MAX_BUBBLES }, (_, i) =>
          gl.getUniformLocation(prog!, `uColors[${i}]`)
        );
        setWebglReady(true);
      } else {
        setWebglReady(false);
      }
    } else {
      setWebglReady(false);
    }

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      setViewport({ w, h });
      if (gl) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      bodiesRef.current.forEach((b) => {
        const nextR = computeResponsiveRadius(w, h, b.sizeFactor);
        b.targetR = nextR;
        b.r = nextR;
        b.x = Math.max(b.r, Math.min(w - b.r, b.x));
        b.y = Math.max(b.r, Math.min(h - b.r, b.y));
      });
    };

    const handlePointerMove = (e: PointerEvent) => {
      parallaxRef.current.x = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      parallaxRef.current.y = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    window.addEventListener("pointermove", handlePointerMove);

    let rafId = 0;
    const startMs = performance.now();

    const frame = (now: number) => {
      const t = (now - startMs) * 0.001;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const isDesktop = w >= 1024;
      const padX = 2;
      const topBound = 2;
      const bottomBound = h - 2;

      const posts = postsRef.current;
      const activeBodies: { post: Post; body: PhysicsBody }[] = [];

      for (const post of posts) {
        const body = bodiesRef.current.get(post.id);
        if (body) activeBodies.push({ post, body });
      }

      // 1. Integrate Kinetic Mood motion + full-viewport wall bounces
      for (const { post, body: b } of activeBodies) {
        const theme = getVibeTheme(post.vibe);
        // Smoothly interpolate radius as people join or urgency grows
        b.r += (b.targetR - b.r) * 0.08;
        if (!b.dragging) {
          const minSpd = 0.55 * theme.speedMult;
          const maxSpd = 1.75 * theme.speedMult;
          b.x += b.vx;
          b.y += b.vy;
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > maxSpd) {
            b.vx *= 0.96;
            b.vy *= 0.96;
          } else if (spd < minSpd && spd > 0.001) {
            b.vx *= 1.02;
            b.vy *= 1.02;
          }

          if (b.x - b.r < padX) {
            b.x = padX + b.r;
            b.vx = Math.abs(b.vx) * theme.restitution;
            b.scaleX = 0.93;
            b.scaleY = 1.06;
          } else if (b.x + b.r > w - padX) {
            b.x = w - padX - b.r;
            b.vx = -Math.abs(b.vx) * theme.restitution;
            b.scaleX = 0.93;
            b.scaleY = 1.06;
          }
          if (b.y - b.r < topBound) {
            b.y = topBound + b.r;
            b.vy = Math.abs(b.vy) * theme.restitution;
            b.scaleX = 1.06;
            b.scaleY = 0.93;
          } else if (b.y + b.r > bottomBound) {
            b.y = bottomBound - b.r;
            b.vy = -Math.abs(b.vy) * theme.restitution;
            b.scaleX = 1.06;
            b.scaleY = 0.93;
          }
        }
        b.scaleX += (1 - b.scaleX) * 0.12;
        b.scaleY += (1 - b.scaleY) * 0.12;
      }

      // 2. Soft bubble-to-bubble elastic collisions
      for (let i = 0; i < activeBodies.length; i++) {
        for (let j = i + 1; j < activeBodies.length; j++) {
          const a = activeBodies[i].body;
          const b = activeBodies[j].body;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minDist = a.r + b.r + (isDesktop ? 26 : 14);
          if (dist < minDist && dist > 0.001) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minDist - dist) * 0.5;
            if (!a.dragging) {
              a.x -= nx * overlap;
              a.y -= ny * overlap;
            }
            if (!b.dragging) {
              b.x += nx * overlap;
              b.y += ny * overlap;
            }
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const e = Math.min(
                getVibeTheme(activeBodies[i].post.vibe).restitution,
                getVibeTheme(activeBodies[j].post.vibe).restitution
              );
              const imp = -(1 + e) * vn * 0.5;
              if (!a.dragging) {
                a.vx -= imp * nx;
                a.vy -= imp * ny;
              }
              if (!b.dragging) {
                b.vx += imp * nx;
                b.vy += imp * ny;
              }
              a.scaleX = 0.95;
              a.scaleY = 1.04;
              b.scaleX = 0.95;
              b.scaleY = 1.04;
            }
          }
        }
      }

      const pxBase = parallaxRef.current.x;
      const pyBase = parallaxRef.current.y;

      // 3. Render WebGL Chromatic Liquid Glass frame
      if (gl && prog) {
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uTime, t);
        gl.uniform2f(uParallax, pxBase, pyBase);
        gl.uniform1i(uCount, activeBodies.length);
        gl.uniform1f(uDpr, dpr);

        for (let i = 0; i < activeBodies.length; i++) {
          const { post, body: b } = activeBodies[i];
          const theme = getVibeTheme(post.vibe);
          const drawX = b.x + pxBase * (isDesktop ? 14 : 7) * b.depth;
          const drawY = b.y + pyBase * (isDesktop ? 12 : 7) * b.depth;

          gl.uniform4f(uBubbles[i], drawX * dpr, drawY * dpr, b.r * dpr, b.depth);
          gl.uniform2f(uScales[i], b.scaleX, b.scaleY);
          gl.uniform3f(
            uColors[i],
            theme.glColor[0],
            theme.glColor[1],
            theme.glColor[2]
          );
        }
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 4. Sync HTML Live Time-Anchor labels 1:1 with glass spheres
      for (const { body: b } of activeBodies) {
        const el = labelNodesRef.current.get(b.id);
        if (!el) continue;
        const drawX = b.x + pxBase * (isDesktop ? 14 : 7) * b.depth;
        const drawY = b.y + pyBase * (isDesktop ? 12 : 7) * b.depth;
        el.style.width = `${b.r * 2}px`;
        el.style.height = `${b.r * 2}px`;
        el.style.transform = `translate3d(${(drawX - b.r).toFixed(1)}px, ${(drawY - b.r).toFixed(1)}px, 0) scale(${b.scaleX.toFixed(3)}, ${b.scaleY.toFixed(3)})`;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  const isDesktop = viewport.w >= 768;

  return (
    <section
      ref={containerRef}
      aria-label="Nearby social circles"
      className="relative h-full w-full overflow-hidden"
    >
      {/* Full-Bleed WebGL Chromatic Liquid Glass Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Fallback ambient pastel wash if WebGL is unavailable */}
      {!webglReady && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#FAF9F6]"
          style={{
            background:
              "radial-gradient(ellipse 70% 55% at 18% 20%, rgba(254,215,170,0.45), transparent 62%), radial-gradient(ellipse 65% 50% at 84% 26%, rgba(167,243,208,0.38), transparent 60%), radial-gradient(ellipse 65% 55% at 74% 76%, rgba(186,230,253,0.42), transparent 62%), #FAF9F6",
          }}
        />
      )}

      {/* Softly out-of-focus 24h Past Ghost Bubble Labels */}
      {pastPosts.length > 0 && (
        <div
          aria-label="Recent circles from the past 24 hours"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
        >
          {pastPosts.slice(0, 4).map((post, idx) => {
            const coord = GHOST_LABEL_COORDS[idx % GHOST_LABEL_COORDS.length];
            return (
              <div
                key={post.id}
                style={{
                  left: coord.left,
                  top: coord.top,
                  transform: "translate(-50%, -50%)",
                  filter: "blur(0.45px)",
                }}
                className="absolute w-24 text-center opacity-40 sm:w-28"
              >
                <p className="text-[9px] font-medium text-stone-500">
                  {formatEndedAgo(post.expires_at, nowMs)}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[10px] font-medium leading-tight text-stone-600">
                  {post.body}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Live Time-Anchor Labels synced 1:1 with WebGL Glass Orbs */}
      <div className="absolute inset-0 z-10 overflow-hidden">
        {visiblePosts.map((post) => {
          const theme = getVibeTheme(post.vibe);
          const timeLeft = formatTimeRemaining(post.expires_at, nowMs);

          return (
            <button
              key={post.id}
              ref={(node) => {
                if (node) labelNodesRef.current.set(post.id, node);
                else labelNodesRef.current.delete(post.id);
              }}
              type="button"
              aria-label={`Join ${theme.label} circle: ${post.body}. ${post.member_count} in circle. ${timeLeft} left.`}
              onPointerDown={(e) => {
                const body = bodiesRef.current.get(post.id);
                if (!body) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                body.dragging = true;
                body.moved = false;
                body.downX = e.clientX;
                body.downY = e.clientY;
                body.lastX = e.clientX;
                body.lastY = e.clientY;
                body.scaleX = 1.05;
                body.scaleY = 0.95;
              }}
              onPointerMove={(e) => {
                const body = bodiesRef.current.get(post.id);
                if (!body || !body.dragging) return;
                const nx = e.clientX;
                const ny = e.clientY;
                if (Math.hypot(nx - body.downX, ny - body.downY) > 6) {
                  body.moved = true;
                }
                body.vx = (nx - body.lastX) * 0.42;
                body.vy = (ny - body.lastY) * 0.42;
                const w = containerRef.current?.clientWidth || window.innerWidth;
                const h =
                  containerRef.current?.clientHeight || window.innerHeight;
                body.x = Math.max(body.r, Math.min(w - body.r, nx));
                body.y = Math.max(body.r, Math.min(h - body.r, ny));
                body.lastX = nx;
                body.lastY = ny;
              }}
              onPointerUp={() => {
                const body = bodiesRef.current.get(post.id);
                if (!body || !body.dragging) return;
                body.dragging = false;
                if (!body.moved) {
                  onSelectLivePost(post);
                }
              }}
              onPointerCancel={() => {
                const body = bodiesRef.current.get(post.id);
                if (body) body.dragging = false;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectLivePost(post);
                }
              }}
              style={
                !webglReady
                  ? {
                      background: theme.fallbackGlassBg,
                      border: "1px solid rgba(255,255,255,0.85)",
                      backdropFilter: "blur(16px) saturate(180%)",
                    }
                  : undefined
              }
              className="absolute left-0 top-0 flex cursor-grab select-none flex-col items-center justify-center rounded-full text-center touch-none will-change-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/60 active:cursor-grabbing"
            >
              <span
                className={`${
                  isDesktop ? "text-[10px]" : "text-[9px]"
                } font-bold uppercase tracking-[0.12em] tabular-nums`}
                style={{
                  color: theme.timeColor,
                  textShadow: "0 1px 8px rgba(255,255,255,0.95)",
                }}
              >
                {timeLeft} left
              </span>
              <p
                className={`mt-1 line-clamp-3 px-5 ${
                  isDesktop ? "text-[15px]" : "text-[13px]"
                } font-semibold leading-[1.22] tracking-[-0.01em] text-stone-900`}
                style={{ textShadow: "0 1px 10px rgba(255,255,255,0.92)" }}
              >
                {post.body}
              </p>
              <span
                className={`mt-2 inline-flex items-center rounded-full bg-white/55 px-2.5 py-0.5 ${
                  isDesktop ? "text-[11px]" : "text-[10px]"
                } font-medium text-stone-700 backdrop-blur-sm`}
                style={{ border: "0.5px solid rgba(255,255,255,0.85)" }}
              >
                {post.member_count} in circle
              </span>
            </button>
          );
        })}
      </div>

      {/* Loading / Quiet State Liquid Glass Squircle Card */}
      {!isLoadingPosts && livePosts.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-6">
          <div className="lg-sheet lg-sheen pointer-events-auto w-full max-w-xs p-7 text-center">
            <div className="relative z-10 mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-100/90 to-orange-50/70 shadow-inner">
              <span className="h-3 w-3 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
            </div>
            <h2 className="relative z-10 text-base font-bold tracking-tight text-stone-900">
              {selectedFilter === "all"
                ? "Quiet on your block right now"
                : `No live ${selectedFilter} circles nearby`}
            </h2>
            <p className="relative z-10 mt-1.5 text-xs leading-relaxed text-stone-500">
              {pastPosts.length > 0
                ? `${pastPosts.length} circles popped earlier today. Be the first to spark the next one within 200m.`
                : "Start a 2-hour anonymous circle for coffee, a dog walk, or lending a hand."}
            </p>
            <button
              type="button"
              onClick={onSparkClick}
              className="lg-dark lg-interactive relative z-10 mt-5 inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
            >
              <Plus className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">Spark the first circle</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
