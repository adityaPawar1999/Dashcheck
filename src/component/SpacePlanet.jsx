import React, { useEffect, useMemo, useRef, useState } from "react";

// Single-file React page: realistic procedural planet rendered with a WebGL2 shader.
// No extra libraries needed. The planet is a TRUE 3D sphere (proper curvature, lighting,
// atmosphere) with: continents, mountains with snow, deserts, rainforests, savanna,
// taiga/tundra, lakes, rivers, islands, shallow turquoise seas, polar ice, volumetric-looking
// clouds with shadows on the ground, ocean sun-glint, and city lights on the night side.
//
// Usage: import SpacePlanet from "./SpacePlanet"; then render <SpacePlanet />.

const SPEED = 0.07; // planet rotation speed (radians per second). Bigger = faster.

/* ------------------------------------------------------------------ */
/* Shaders                                                             */
/* ------------------------------------------------------------------ */
const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uAngle;
out vec4 outColor;

const float SEA = 0.54;
const mat3 M3 = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

float sq(float x) { return x * x; }

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}

float fbm(vec3 p, int oct) {
  float s = 0.0, a = 0.5, n = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= oct) break;
    s += a * noise(p);
    n += a;
    a *= 0.5;
    p = M3 * p * 2.02;
  }
  return s / n;
}

float ridged(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
    s += a * n * n;
    a *= 0.5;
    p = M3 * p * 2.03;
  }
  return s / 0.9375;
}

mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }

// raw "continent" height field
float baseH(vec3 q) {
  float w = noise(q * 2.3 + 3.1);
  vec3 p = q * 1.35 + vec3(1.7, 9.2, 3.1) + (w - 0.5) * vec3(0.9, 0.7, 1.1);
  float h = fbm(p, 5);
  return 0.5 + (h - 0.5) * 1.6;
}

// land elevation (0 at sea level) incl. mountain ridges
float terrainH(vec3 q, float h) {
  float e = max(h - SEA, 0.0) / (1.0 - SEA);
  float m = ridged(q * 3.3 + vec3(4.0, 1.0, 7.0));
  float mtn = m * smoothstep(0.06, 0.32, e);
  return e + mtn * 0.38;
}

float clouds(vec3 p) {
  vec3 d = vec3(uTime * 0.004);
  float w = fbm(p * 1.6 + vec3(3.0, 1.0, 5.0) + d, 3);
  float c = fbm(p * 2.6 + w * 1.6 + vec3(8.0, 2.0, 1.0) + d, 5);
  return smoothstep(0.50, 0.74, c);
}

// Lightning: flashes inside storm cells (in cloud space, so storms drift with the clouds)
float lightning(vec3 p, float t) {
  vec3 g = p * 2.4;
  vec3 id = floor(g);
  vec3 f = fract(g) - 0.5;
  vec3 c = (vec3(hash(id + 1.1), hash(id + 2.2), hash(id + 3.3)) - 0.5) * 0.24;
  float d = length(f - c);

  float rnd = hash(id);
  float stormy = step(0.45, rnd);                       // not every cell is stormy
  float period = 4.0 + hash(id + 7.3) * 8.0;
  float tt = fract(t / period + hash(id + 5.5)) * period; // seconds into this cell's cycle

  // quick double/triple flicker, then silence
  float fl = exp(-tt * 8.0) * (0.55 + 0.45 * step(0.5, fract(tt * 13.0)));
  fl += 0.8 * exp(-max(tt - 0.22, 0.0) * 16.0) * step(0.22, tt);
  fl *= 1.0 - smoothstep(0.35, 0.5, tt);

  float glow = exp(-sq(d / 0.17));
  return fl * glow * stormy;
}

void main() {
  float minr = min(uRes.x, uRes.y);
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * minr);
  vec2 p = uv / 0.78;
  float r = length(p);
  if (r > 1.5) { outColor = vec4(0.0); return; }
  float px = 1.0 / (0.5 * minr * 0.78);

  vec3 L = normalize(vec3(-0.75, 0.32, 0.58));   // sun direction (view space)
  vec3 atmo = vec3(0.30, 0.55, 1.0);

  // outer atmosphere glow
  vec2 dir = r > 0.0001 ? p / r : vec2(0.0);
  float lightSide = smoothstep(-0.7, 0.9, dot(dir, normalize(L.xy)));
  float outer = exp(-max(r - 1.0, 0.0) * 16.0) * (1.0 - smoothstep(1.15, 1.5, r));
  float ga = outer * (0.07 + 0.55 * lightSide);

  float cover = 1.0 - smoothstep(1.0 - 1.5 * px, 1.0, r);
  vec3 pc = vec3(0.0);

  if (cover > 0.0) {
    float z = sqrt(max(1.0 - r * r, 0.0));
    vec3 n = normalize(vec3(p, z));

    mat3 Rt = rotZ(-0.38) * rotX(0.5);          // axial tilt
    mat3 R  = Rt * rotY(uAngle);                // surface rotation
    mat3 Rc = Rt * rotY(uAngle * 1.12 + 0.7);   // clouds rotate a little faster
    vec3 q  = n * R;                            // point on planet (object space)
    vec3 qc = n * Rc;                           // point in cloud space

    float lat = abs(q.y);
    float h = baseH(q);
    float e = max(h - SEA, 0.0) / (1.0 - SEA);
    float landMask = smoothstep(SEA - 0.003, SEA + 0.006, h);
    float T0 = terrainH(q, h);

    // ---- bump-mapped normal (mountains get real shading) ----
    vec3 nv = n;
    if (landMask > 0.0) {
      float eps = 0.004;
      vec3 qx = q + vec3(eps, 0.0, 0.0);
      vec3 qy = q + vec3(0.0, eps, 0.0);
      vec3 qz = q + vec3(0.0, 0.0, eps);
      float tx = terrainH(qx, baseH(qx));
      float ty = terrainH(qy, baseH(qy));
      float tz = terrainH(qz, baseH(qz));
      vec3 gv = vec3(tx - T0, ty - T0, tz - T0) / eps;
      gv -= q * dot(gv, q);
      vec3 no = normalize(q - gv * 0.04);
      nv = normalize(R * no);
    }

    // ---- climate ----
    float nTemp = noise(q * 3.0 + vec3(2.0, 5.0, 1.0));
    float moist = fbm(q * 2.4 + vec3(7.3, 1.1, 4.2), 3);
    moist -= 0.28 * exp(-sq((lat - 0.3) / 0.13));
    moist += 0.14 * exp(-sq(lat / 0.22));
    float temp = 1.0 - pow(lat, 1.5) * 1.2 - max(T0 - 0.05, 0.0) * 0.7 + (nTemp - 0.5) * 0.25;

    // ---- land colours ----
    vec3 grass   = vec3(0.30, 0.48, 0.17);
    vec3 forest  = vec3(0.13, 0.31, 0.12);
    vec3 rainf   = vec3(0.03, 0.25, 0.08);
    vec3 savan   = vec3(0.58, 0.54, 0.24);
    vec3 taiga   = vec3(0.14, 0.27, 0.20);
    vec3 tundra  = vec3(0.50, 0.53, 0.45);
    vec3 desertC = mix(vec3(0.83, 0.65, 0.38), vec3(0.68, 0.40, 0.23), noise(q * 7.0));
    vec3 rock    = mix(vec3(0.44, 0.39, 0.34), vec3(0.32, 0.29, 0.27), noise(q * 25.0));
    vec3 snow    = vec3(0.96, 0.97, 1.0);
    vec3 icec    = vec3(0.92, 0.96, 1.0);

    float hot     = smoothstep(0.55, 0.70, temp);
    float dry     = 1.0 - smoothstep(0.38, 0.52, moist);
    float desertF = hot * dry;
    float rainF   = hot * smoothstep(0.50, 0.62, moist);
    float savF    = smoothstep(0.52, 0.70, temp) * (1.0 - smoothstep(0.50, 0.60, moist)) * (1.0 - desertF);
    float forF    = smoothstep(0.35, 0.50, temp) * (1.0 - hot) * smoothstep(0.42, 0.55, moist);
    float taigaF  = 1.0 - smoothstep(0.20, 0.38, temp);
    float tundraF = 1.0 - smoothstep(0.08, 0.20, temp);

    vec3 land = grass;
    land = mix(land, desertC, desertF);
    land = mix(land, rainf, rainF);
    land = mix(land, savan, savF * 0.8);
    land = mix(land, forest, forF);
    land = mix(land, taiga, taigaF);
    land = mix(land, tundra, tundraF);

    float rockF = smoothstep(0.26, 0.50, T0);
    float snowLine = 0.50 + max(temp, 0.0) * 0.45;
    float snowF = smoothstep(snowLine - 0.06, snowLine + 0.06, T0);
    float iceF = smoothstep(0.88, 0.95, lat + (nTemp - 0.5) * 0.08);

    land = mix(land, rock, rockF);
    land = mix(land, snow, snowF);
    land *= 0.88 + 0.24 * noise(q * 40.0);

    // beach
    float sandF = (1.0 - smoothstep(0.0, 0.025, e)) * (1.0 - iceF);
    land = mix(land, vec3(0.86, 0.78, 0.55), sandF * 0.8);

    // rivers (thin winding lines)
    vec3 rp = q * 4.2 + vec3(6.0, 2.0, 9.0) + 0.35 * noise(q * 11.0);
    float rv = abs(noise(rp) - 0.5);
    float rivF = (1.0 - smoothstep(0.0, 0.03, rv))
               * smoothstep(0.015, 0.05, T0) * (1.0 - smoothstep(0.30, 0.45, T0))
               * (1.0 - desertF) * smoothstep(0.35, 0.50, moist) * (1.0 - iceF);
    land = mix(land, vec3(0.12, 0.36, 0.60), rivF * 0.9);

    land = mix(land, icec, iceF);

    // lakes
    float lakeN = fbm(q * 5.5 + vec3(1.0, 7.0, 3.0), 3);
    float lakeF = landMask * smoothstep(0.64, 0.67, lakeN)
                * (1.0 - smoothstep(0.10, 0.28, T0)) * (1.0 - desertF * 0.6) * (1.0 - iceF);

    // ---- ocean colours ----
    float depthT = smoothstep(SEA - 0.16, SEA, h);
    vec3 ocean = mix(vec3(0.01, 0.06, 0.20), vec3(0.04, 0.32, 0.50), pow(depthT, 1.6));
    ocean = mix(ocean, vec3(0.12, 0.58, 0.64), smoothstep(SEA - 0.035, SEA, h) * 0.7);
    ocean *= 0.92 + 0.16 * noise(q * 30.0);
    float iceO = smoothstep(0.86, 0.93, lat + (nTemp - 0.5) * 0.08);

    vec3 albedo = mix(land, vec3(0.06, 0.25, 0.42), lakeF);
    albedo = mix(ocean, albedo, landMask);
    albedo = mix(albedo, icec, iceO * (1.0 - landMask));

    float water = max(1.0 - landMask, lakeF) * (1.0 - max(iceO, iceF));

    // ---- clouds & their shadows ----
    vec3 Lc = L * Rc;
    float cl  = clouds(qc);
    float clS = clouds(qc + Lc * 0.035);

    // ---- lighting ----
    float dayGeo = dot(n, L);
    float sunMask = smoothstep(-0.06, 0.14, dayGeo);
    float diff = max(dot(nv, L), 0.0) * sunMask;

    vec3 Hh = normalize(L + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(dot(n, Hh), 0.0), 110.0) * 0.9 * water * sunMask * (1.0 - cl);

    vec3 col = albedo * (0.025 + diff * 1.15 * (1.0 - 0.55 * clS));
    col += spec * vec3(1.0, 0.95, 0.85);

    // ---- city lights (night side) ----
    float night = 1.0 - smoothstep(-0.12, 0.10, dayGeo);
    float popN = fbm(q * 7.0 + vec3(3.0, 9.0, 2.0), 3);
    float dots = step(0.78, noise(q * 60.0));
    float dens = smoothstep(0.52, 0.66, popN) * (1.0 - smoothstep(0.20, 0.40, T0))
               * (1.0 - desertF * 0.8) * (1.0 - iceF) * landMask * (1.0 - lakeF);
    col += vec3(1.0, 0.72, 0.35) * dots * dens * night * (1.0 - cl * 0.85) * 1.5;
    col += vec3(1.0, 0.6, 0.3) * dens * night * 0.06 * (1.0 - cl * 0.8);

    // ---- cloud layer ----
    // stormy regions: dark, heavy, thicker clouds
    float stormRegion = smoothstep(0.50, 0.66, noise(qc * 1.4 + vec3(5.0, 3.0, 8.0)));
    float clThick = min(1.0, cl * (1.0 + 0.5 * stormRegion));

    vec3 cloudCol = vec3(1.0) * (0.05 + max(dot(n, L), 0.0) * sunMask * 1.0);
    cloudCol = mix(cloudCol, vec3(0.9, 0.55, 0.4) * 0.5, exp(-sq(dayGeo / 0.12)) * 0.4);
    // storm clouds turn dark slate-grey, with a bit of variation for a billowy look
    vec3 darkCol = cloudCol * vec3(0.20, 0.22, 0.28) * (0.7 + 0.6 * noise(qc * 14.0));
    cloudCol = mix(cloudCol, darkCol, stormRegion * 0.9);
    col = mix(col, cloudCol, clThick * 0.94);

    // ---- lightning: flashes light up the dark storm clouds from inside ----
    float lt = lightning(qc, uTime) * stormRegion * smoothstep(0.3, 0.8, clThick);
    col += vec3(0.72, 0.82, 1.0) * lt * 2.6 * (1.0 - 0.6 * sunMask);

    // ---- atmosphere on the limb ----
    float rim = pow(1.0 - n.z, 2.6);
    float dayLit = smoothstep(-0.25, 0.60, dayGeo);
    col += atmo * rim * (0.20 + 0.9 * dayLit);
    col += vec3(1.0, 0.5, 0.2) * exp(-sq(dayGeo / 0.14)) * rim * 0.7;

    pc = pow(max(col, 0.0), vec3(0.92));
  }

  vec3 rgb = pc * cover + atmo * ga * (1.0 - cover);
  float a = cover + ga * (1.0 - cover);
  outColor = vec4(rgb, a);
}`;

/* ------------------------------------------------------------------ */
/* Page styles                                                         */
/* ------------------------------------------------------------------ */
const css = `
  html, body, #root { margin: 0; height: 100%; background: #000; }

  .space {
    position: relative;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background: radial-gradient(ellipse at center, #0b1030 0%, #05061a 55%, #000 100%);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .nebula {
    position: absolute;
    border-radius: 50%;
    filter: blur(60px);
    opacity: 0.35;
    pointer-events: none;
  }

  .star {
    position: absolute;
    background: #fff;
    border-radius: 50%;
    animation: twinkle ease-in-out infinite;
  }
  @keyframes twinkle {
    0%, 100% { opacity: 0.15; transform: scale(0.8); }
    50%      { opacity: 1;    transform: scale(1.2); }
  }

  /* planet box; the canvas is 1/0.78 larger so the atmosphere glow has room */
  .planet-wrap {
    position: relative;
    width: min(55.5vmin, 420px);   /* 25% smaller than before (was 74vmin / 560px) */
    height: min(55.5vmin, 420px);
  }

  /* full-screen layers for the rocks orbiting behind / in front of the planet */
  .rock-layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .planet-canvas {
    position: absolute;
    width: 128.2%;
    height: 128.2%;
    left: -14.1%;
    top: -14.1%;
    display: block;
  }

  .label {
    position: absolute;
    bottom: 5vh;
    width: 100%;
    text-align: center;
    color: rgba(255,255,255,0.6);
    font-family: system-ui, sans-serif;
    letter-spacing: 6px;
    font-size: 13px;
    text-transform: uppercase;
  }
  .error {
    color: #ffb4b4;
    font-family: system-ui, sans-serif;
    text-align: center;
    padding: 24px;
  }
`;

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */
/* ---------------- Orbiting rocks: real 3D, ray-marched asteroids (WebGL2) ---------------- */
const ROCK_VERT = `#version 300 es
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uSize;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vec2 pix = uCenter + corner * 0.5 * uSize;
  gl_Position = vec4(pix / uRes * 2.0 - 1.0, 0.0, 1.0);
}`;

const ROCK_FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uCenter;     // rock centre in device pixels (GL origin: bottom-left)
uniform float uSize;      // quad size in device pixels
uniform mat3 uRot;        // rock tumble rotation (object -> view)
uniform vec3 uAxes;       // ellipsoid half-axes
uniform vec3 uColor;      // base rock colour
uniform float uSeed;
uniform float uShadow;    // 1 = inside the planet's shadow
uniform vec3 uToPlanet;   // unit vector from rock toward the planet (for earthshine)
uniform vec2 uPlanetC;    // planet centre in device pixels
uniform float uPlanetR;   // planet radius in device pixels
uniform float uBehind;    // 1 = rock is behind the planet
out vec4 outColor;

const mat3 M3 = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
vec3 hash3(vec3 p) {
  return vec3(hash(p), hash(p + vec3(17.1, 3.3, 5.7)), hash(p + vec3(9.2, 41.7, 13.3)));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
float fbm3(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += a * noise(p);
    a *= 0.5;
    p = M3 * p * 2.03;
  }
  return s / 0.875;
}

// distance to the nearest crater centre (cellular noise)
float worley(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float d = 10.0;
  for (int z = -1; z <= 1; z++) {
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 r = g + hash3(i + g) - f;
        d = min(d, dot(r, r));
      }
    }
  }
  return sqrt(d);
}

// full surface detail: x = height displacement, y = crater bowl amount
vec2 surface(vec3 p) {
  vec3 s = p + uSeed;
  float big = noise(s * 1.1) - 0.5;
  float mid = fbm3(s * 2.4) - 0.5;
  float w = worley(s * 2.6);
  float bowl = 1.0 - smoothstep(0.08, 0.34, w);
  float rim = smoothstep(0.28, 0.36, w) * (1.0 - smoothstep(0.36, 0.48, w));
  float grit = (noise(s * 9.0) - 0.5) * 0.035 + (noise(s * 21.0) - 0.5) * 0.015;
  return vec2(big * 0.32 + mid * 0.20 - bowl * bowl * 0.06 + rim * 0.022 + grit, bowl);
}

// cheap shape (lumpy ellipsoid) used for ray marching
float mapC(vec3 p) {
  vec3 q = p / uAxes;
  float base = (length(q) - 1.0) * min(min(uAxes.x, uAxes.y), uAxes.z);
  vec3 s = p + uSeed;
  return base - ((noise(s * 1.1) - 0.5) * 0.30 + (fbm3(s * 2.4) - 0.5) * 0.16);
}
// detailed shape (with craters) used for lighting normals
float mapF(vec3 p) {
  vec3 q = p / uAxes;
  float base = (length(q) - 1.0) * min(min(uAxes.x, uAxes.y), uAxes.z);
  return base - surface(p).x;
}

void main() {
  vec2 pl = (gl_FragCoord.xy - uCenter) / (0.5 * uSize);
  if (dot(pl, pl) > 1.4) discard;
  float pxs = 2.0 / uSize;                 // one pixel in local units

  // orthographic ray marching, looking down -z
  vec3 ro = vec3(pl, 1.6);
  float t = 0.0;
  float dmin = 1e9;
  vec3 pmin = ro;
  bool hit = false;
  for (int i = 0; i < 22; i++) {
    vec3 pos = ro + vec3(0.0, 0.0, -t);
    float d = mapC(pos * uRot);
    if (d < dmin) { dmin = d; pmin = pos; }
    if (d < 0.003) { hit = true; pmin = pos; break; }
    t += d * 0.8;
    if (t > 3.2) break;
  }

  float alpha = hit ? 1.0 : 1.0 - smoothstep(0.0, 1.2 * pxs, dmin);
  if (alpha < 0.02) discard;

  vec3 po = pmin * uRot;                   // object-space surface point

  // normal from the detailed surface (tetrahedron technique)
  vec2 k = vec2(1.0, -1.0);
  float h = 0.02;
  vec3 nO = normalize(
      k.xyy * mapF(po + k.xyy * h) +
      k.yyx * mapF(po + k.yyx * h) +
      k.yxy * mapF(po + k.yxy * h) +
      k.xxx * mapF(po + k.xxx * h));
  vec3 nV = normalize(uRot * nO);

  // material
  vec2 sf = surface(po);
  float tone = fbm3(po * 3.1 + uSeed * 1.7);
  vec3 alb = uColor * (0.55 + 0.9 * tone);
  alb *= 1.0 - 0.28 * sf.y;                                           // darker crater floors
  alb = mix(alb, alb * 1.25 + 0.03, smoothstep(0.65, 0.80, noise(po * 6.0 + uSeed)) * 0.5);

  // lighting: sun + earthshine from the planet + a tiny ambient
  vec3 L = normalize(vec3(-0.75, 0.32, 0.58));
  float ndl = dot(nV, L);
  float sun = max(ndl, 0.0) * (1.0 - uShadow) * 1.35;
  float es = max(dot(nV, uToPlanet), 0.0);
  float spec = pow(max(dot(reflect(-L, nV), vec3(0.0, 0.0, 1.0)), 0.0), 14.0) * 0.06 * (1.0 - uShadow);

  vec3 col = alb * (sun * vec3(1.0, 0.96, 0.88) + es * vec3(0.09, 0.15, 0.28) + 0.015) + spec;
  col = pow(max(col, 0.0), vec3(0.92));

  // hidden by the planet when behind it
  if (uBehind > 0.5) {
    float dpl = length(gl_FragCoord.xy - uPlanetC);
    alpha *= smoothstep(uPlanetR - 0.5, uPlanetR + 1.0, dpl);
  }

  outColor = vec4(col * alpha, alpha);
}`;


/* ---------------- Starlink satellites: tiny glinting solar-panel sprites ---------------- */
const SAT_VERT = `#version 300 es
uniform vec2 uRes;
in vec2 aPos;     // centre in device pixels (GL origin: bottom-left)
in vec4 aInfo;    // x: orientation, y: brightness, z: 1 = behind the planet, w: sprite size in px
out vec4 vInfo;
void main() {
  gl_Position = vec4(aPos / uRes * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = aInfo.w;
  vInfo = aInfo;
}`;

const SAT_FRAG = `#version 300 es
precision highp float;
uniform vec2 uPlanetC;
uniform float uPlanetR;
in vec4 vInfo;
out vec4 outColor;
void main() {
  if (vInfo.z > 0.5 && length(gl_FragCoord.xy - uPlanetC) < uPlanetR) discard;   // hidden by the planet
  vec2 pc = gl_PointCoord * 2.0 - 1.0;
  float c = cos(vInfo.x), s = sin(vInfo.x);
  vec2 q = vec2(c * pc.x + s * pc.y, -s * pc.x + c * pc.y);

  // long thin solar array + small bright bus in the middle
  float panel = (1.0 - smoothstep(0.62, 0.80, abs(q.x))) * (1.0 - smoothstep(0.13, 0.22, abs(q.y)));
  float bus   = (1.0 - smoothstep(0.08, 0.16, abs(q.x))) * (1.0 - smoothstep(0.22, 0.32, abs(q.y)));
  float b = vInfo.y;
  float glint = max(b - 1.0, 0.0);
  float lit = min(b, 1.0);

  float halo = exp(-dot(pc, pc) * 7.0) * glint;
  vec3 col = vec3(0.45, 0.55, 0.85) * panel * 0.75 + vec3(0.92, 0.92, 0.95) * bus;
  col = col * lit + vec3(0.85, 0.93, 1.0) * (panel + bus) * glint * 0.8 + vec3(0.8, 0.9, 1.0) * halo;
  float a = clamp(max(panel * 0.85, bus) * lit + halo * 0.9 + (panel + bus) * glint * 0.4, 0.0, 1.0);
  outColor = vec4(min(col, vec3(1.0)) * a / max(a, 0.001), a);
}`;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// axis-angle -> column-major 3x3 rotation matrix
function rotationMatrix(ax, ay, az, ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const t = 1 - c;
  return new Float32Array([
    t * ax * ax + c, t * ax * ay + s * az, t * ax * az - s * ay,
    t * ax * ay - s * az, t * ay * ay + c, t * ay * az + s * ax,
    t * ax * az + s * ay, t * ay * az - s * ax, t * az * az + c,
  ]);
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */
export default function SpacePlanet() {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const frontRef = useRef(null);
  const [error, setError] = useState(null);

  const stars = useMemo(
    () =>
      Array.from({ length: 170 }, (_, i) => ({
        id: i,
        top: Math.random() * 100,
        left: Math.random() * 100,
        size: Math.random() * 2.5 + 0.5,
        duration: Math.random() * 3 + 2,
        delay: Math.random() * 5,
      })),
    []
  );

  // Real 3D asteroids: each rock is ray-marched in a WebGL2 shader (lumpy shape + craters +
  // proper lighting) and orbits the planet. Rocks behind the planet are hidden by its disc,
  // rocks passing through the planet's shadow go dark (lit only by faint blue earthshine).
  useEffect(() => {
    const cv = frontRef.current;
    const wrap = wrapRef.current;
    if (!cv || !wrap) return;

    const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, ROCK_VERT);
    const fs = compile(gl.FRAGMENT_SHADER, ROCK_FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(prog));
      return;
    }
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const U = {};
    [
      "uRes", "uCenter", "uSize", "uRot", "uAxes", "uColor", "uSeed",
      "uShadow", "uToPlanet", "uPlanetC", "uPlanetR", "uBehind",
    ].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));

    // ---- Starlink satellites (small points on low orbits close to the planet) ----
    const sprog = gl.createProgram();
    gl.attachShader(sprog, compile(gl.VERTEX_SHADER, SAT_VERT));
    gl.attachShader(sprog, compile(gl.FRAGMENT_SHADER, SAT_FRAG));
    gl.linkProgram(sprog);
    const satOK = gl.getProgramParameter(sprog, gl.LINK_STATUS);
    if (!satOK) console.error(gl.getProgramInfoLog(sprog));
    const SU = {
      uRes: gl.getUniformLocation(sprog, "uRes"),
      uPlanetC: gl.getUniformLocation(sprog, "uPlanetC"),
      uPlanetR: gl.getUniformLocation(sprog, "uPlanetR"),
    };
    const satRand = mulberry(777);
    const sats = [];
    const addPlane = (inc, node, count, rho, train) => {
      const phase0 = satRand() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        sats.push({
          rho: rho + (satRand() - 0.5) * 0.006,
          inc,
          node,
          th0: phase0 + (train ? i * 0.05 : (i / count) * Math.PI * 2 + (satRand() - 0.5) * 0.12),
          flashRate: 0.5 + satRand() * 0.9,
          flashPhase: satRand() * Math.PI * 2,
        });
      }
    };
    for (let i = 0; i < 5; i++) addPlane(0.925, i * 1.26, 9, 1.09, false);   // 53 deg shell
    for (let i = 0; i < 3; i++) addPlane(1.22, 0.5 + i * 2.1, 8, 1.11, false); // 70 deg shell
    for (let i = 0; i < 2; i++) addPlane(1.70, 1.0 + i * 2.4, 7, 1.13, false); // polar shell
    addPlane(0.925, 0.4, 10, 1.085, true);                                     // a fresh "Starlink train"
    const satData = new Float32Array(sats.length * 6);
    const satVao = gl.createVertexArray();
    const satBuf = gl.createBuffer();
    if (satOK) {
      gl.bindVertexArray(satVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, satBuf);
      gl.bufferData(gl.ARRAY_BUFFER, satData.byteLength, gl.DYNAMIC_DRAW);
      const aPos = gl.getAttribLocation(sprog, "aPos");
      const aInfo = gl.getAttribLocation(sprog, "aInfo");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(aInfo);
      gl.vertexAttribPointer(aInfo, 4, gl.FLOAT, false, 24, 8);
      gl.bindVertexArray(null);
    }
    const orbitPos = (rho, inc, node, th) => {
      const x = rho * Math.cos(th);
      const z = rho * Math.sin(th);
      const y1 = z * Math.sin(inc);
      const z1 = z * Math.cos(inc);
      const cn = Math.cos(node);
      const sn = Math.sin(node);
      return [x * cn - y1 * sn, x * sn + y1 * cn, z1];
    };

    const COLORS = [
      [0.62, 0.57, 0.50], // grey-brown
      [0.55, 0.55, 0.55], // grey
      [0.62, 0.45, 0.32], // rusty
      [0.40, 0.38, 0.36], // dark carbonaceous
    ];

    const rand = mulberry(20261203);
    const rocks = [];
    const add = (big, belt) => {
      const rho = belt ? 1.4 + rand() * 1.0 : 1.25 + rand() * 1.5;
      const ax = rand() - 0.5, ay = rand() - 0.5, az = rand() - 0.5;
      const al = Math.hypot(ax, ay, az) || 1;
      rocks.push({
        rho,
        inc: belt ? 0.5 + (rand() - 0.5) * 0.16 : (rand() - 0.5) * 2.2,   // 0.5 = planet's equator tilt
        node: belt ? 0.38 : (rand() - 0.5) * 1.6,
        th0: rand() * Math.PI * 2,
        omega: (0.3 / Math.pow(rho, 1.5)) * (0.9 + rand() * 0.2),
        size: (big ? 0.09 + rand() * 0.07 : 0.024 + rand() * 0.034) * 0.5,         // in planet radii
        axis: [ax / al, ay / al, az / al],
        spin0: rand() * Math.PI * 2,
        spinRate: (0.15 + rand() * 0.6) * (rand() < 0.5 ? -1 : 1),
        axes: [0.52 + rand() * 0.18, 0.38 + rand() * 0.16, 0.36 + rand() * 0.16],
        color: COLORS[Math.floor(rand() * COLORS.length)],
        seed: rand() * 100,
      });
    };
    for (let i = 0; i < 6; i++) add(true, rand() < 0.7);     // larger rocks
    for (let i = 0; i < 50; i++) add(false, rand() < 0.75);  // lots of small rocks

    // sun direction in screen space (x right, y DOWN, z toward viewer): upper-left, in front
    const Ll = Math.hypot(-0.75, -0.32, 0.58);
    const LX = -0.75 / Ll;
    const LY = -0.32 / Ll;
    const LZ = 0.58 / Ll;

    let raf = 0;
    const start = performance.now();
    const frame = (now) => {
      const t = (now - start) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(2, Math.floor(cv.clientWidth * dpr));
      const h = Math.max(2, Math.floor(cv.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindVertexArray(null);
      gl.uniform2f(U.uRes, w, h);

      const wr = wrap.getBoundingClientRect();
      const cr = cv.getBoundingClientRect();
      const cx = wr.left + wr.width / 2 - cr.left;
      const cy = wr.top + wr.height / 2 - cr.top;
      const R = wr.width / 2;
      gl.uniform2f(U.uPlanetC, cx * dpr, h - cy * dpr);
      gl.uniform1f(U.uPlanetR, R * dpr);

      const items = [];
      for (const k of rocks) {
        const th = k.th0 - k.omega * t;                    // prograde (same way the planet spins)
        const x = k.rho * Math.cos(th);
        const z = k.rho * Math.sin(th);
        const y1 = z * Math.sin(k.inc);
        const z1 = z * Math.cos(k.inc);
        const cn = Math.cos(k.node);
        const sn = Math.sin(k.node);
        items.push({ k, x2: x * cn - y1 * sn, y2: x * sn + y1 * cn, z1 });
      }
      items.sort((a, b) => a.z1 - b.z1);                   // far -> near

      for (const { k, x2, y2, z1 } of items) {
        // inside the planet's shadow?
        const tL = x2 * LX + y2 * LY + z1 * LZ;
        const perp = Math.sqrt(Math.max(x2 * x2 + y2 * y2 + z1 * z1 - tL * tL, 0));
        const shadow = tL < 0 ? 1 - smooth(0.92, 1.08, perp) : 0;

        const px = (cx + x2 * R) * dpr;
        const py = h - (cy + y2 * R) * dpr;
        const diameter = k.size * R * 2 * (1 + 0.15 * z1) * dpr;
        const quad = diameter * 1.7;
        if (quad < 2) continue;

        const dl = Math.hypot(x2, y2, z1) || 1;
        gl.uniform2f(U.uCenter, px, py);
        gl.uniform1f(U.uSize, quad);
        gl.uniformMatrix3fv(U.uRot, false, rotationMatrix(k.axis[0], k.axis[1], k.axis[2], k.spin0 + k.spinRate * t));
        gl.uniform3f(U.uAxes, k.axes[0], k.axes[1], k.axes[2]);
        gl.uniform3f(U.uColor, k.color[0], k.color[1], k.color[2]);
        gl.uniform1f(U.uSeed, k.seed);
        gl.uniform1f(U.uShadow, shadow);
        gl.uniform3f(U.uToPlanet, -x2 / dl, y2 / dl, -z1 / dl);   // view space is y-up
        gl.uniform1f(U.uBehind, z1 < 0 ? 1 : 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      // ---- satellites ----
      if (satOK) {
        for (let i = 0; i < sats.length; i++) {
          const k = sats[i];
          const th = k.th0 - 0.3 / Math.pow(k.rho, 1.5) * t;
          const [x2, y2, z1] = orbitPos(k.rho, k.inc, k.node, th);
          const [nx, ny] = orbitPos(k.rho, k.inc, k.node, th - 0.02);      // next point -> direction of travel
          const tL = x2 * LX + y2 * LY + z1 * LZ;
          const perp = Math.sqrt(Math.max(x2 * x2 + y2 * y2 + z1 * z1 - tL * tL, 0));
          const shadow = tL < 0 ? 1 - smooth(0.96, 1.02, perp) : 0;          // in the planet's shadow -> dark
          const glint = Math.pow(Math.max(0, Math.sin(t * k.flashRate + k.flashPhase)), 36) * 2.6;
          const o = i * 6;
          satData[o] = (cx + x2 * R) * dpr;
          satData[o + 1] = h - (cy + y2 * R) * dpr;
          satData[o + 2] = Math.atan2(-(ny - y2), nx - x2);                  // screen y is flipped in GL
          satData[o + 3] = (0.72 + glint) * (1 - shadow) + 0.05 * shadow;
          satData[o + 4] = z1 < 0 ? 1 : 0;
          satData[o + 5] = 13 * dpr * (1 + 0.15 * z1);
        }
        gl.useProgram(sprog);
        gl.uniform2f(SU.uRes, w, h);
        gl.uniform2f(SU.uPlanetC, cx * dpr, h - cy * dpr);
        gl.uniform1f(SU.uPlanetR, R * dpr);
        gl.bindVertexArray(satVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, satBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, satData);
        gl.drawArrays(gl.POINTS, 0, sats.length);
        gl.bindVertexArray(null);
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
    });
    if (!gl) {
      setError("WebGL2 is not supported in this browser.");
      return;
    }

    let raf = 0;
    let program;

    try {
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.error(gl.getShaderInfoLog(s));
          throw new Error("Shader compile failed (see console).");
        }
        return s;
      };

      program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error(gl.getProgramInfoLog(program));
        throw new Error("Program link failed (see console).");
      }
      gl.useProgram(program);
    } catch (err) {
      setError(String(err.message || err));
      return;
    }

    const uRes = gl.getUniformLocation(program, "uRes");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uAngle = gl.getUniformLocation(program, "uAngle");

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const w = Math.max(2, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(2, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const start = performance.now();
    const frame = (now) => {
      resize();
      const t = (now - start) / 1000;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uAngle, t * SPEED + 1.2);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      <style>{css}</style>
      <div className="space">
        <div className="nebula" style={{ width: 420, height: 320, top: "6%", left: "4%", background: "#4b2a9a" }} />
        <div className="nebula" style={{ width: 380, height: 300, bottom: "4%", right: "6%", background: "#0f5a8a" }} />

        {stars.map((s) => (
          <span
            key={s.id}
            className="star"
            style={{
              top: `${s.top}%`,
              left: `${s.left}%`,
              width: s.size,
              height: s.size,
              animationDuration: `${s.duration}s`,
              animationDelay: `${s.delay}s`,
            }}
          />
        ))}

        <div className="planet-wrap" ref={wrapRef}>
          {error ? <div className="error">{error}</div> : <canvas ref={canvasRef} className="planet-canvas" />}
        </div>

        <canvas ref={frontRef} className="rock-layer" />

        <div className="label">Planet Earth-X</div>
      </div>
    </>
  );
}
