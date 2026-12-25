// Three folded aurora curtains at blue hour.
// Linear light out, no tone mapping. Render it into a small RGBA16F target;
// in RGBA8 the page colour is below one step and the fades will band.
//
// The curtains are vertical sheets whose footprint wanders over the ground
// plane. The ray walks 28 depth slices and each sheet's thin profile is
// integrated exactly between slices, so there is no banding and no jitter.
export const SKY_FRAG = `#version 300 es
precision highp float;

in vec2 uv;
out vec4 o;
uniform vec2 res;
uniform float time;
uniform vec2 look;
uniform float calm;

const vec3 PAGE = vec3(0.001214, 0.002125, 0.003035); // #04070a
const vec3 GOLD = vec3(1.0, 0.76, 0.12);
const vec3 ICE  = vec3(0.11, 0.60, 1.0);
const vec3 BLUE = vec3(0.040, 0.27, 1.0);
const vec3 NAVY = vec3(0.008, 0.07, 0.40);
const int STEPS = 28;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Signed depth from each of the three sheets at a point on the ground plane.
vec3 sheets(vec2 p, float t) {
  // bending x by depth lets a fold curl back over itself
  vec3 x = p.x + vec3(0.30, 0.42, 0.24) * sin(p.y * vec3(1.5, 1.1, 2.1) + t * vec3(0.9, -0.7, 1.1) + vec3(0.0, 2.0, 4.0));
  vec3 f = vec3(0.95, 0.80, 0.40) * sin(x * vec3(1.75, 1.30, 2.3) + t * vec3(0.8, -0.6, 1.0) + vec3(0.4, 2.6, 1.0))
         + vec3(0.30, 0.30, 0.16) * sin(x * vec3(4.1, 3.1, 5.3) - t * vec3(1.3, -1.0, 1.7) + vec3(1.0, 0.0, 3.0));
  return p.y - vec3(6.0, 8.6, 3.9) + vec3(0.62, 0.35, 0.30) * p.x - f;
}

vec3 primitive(vec3 s) { return s / sqrt(1.0 + s * s); }

void main() {
  vec3 c = vec3(0.0);
  float mask = mix(0.16, 1.0, smoothstep(0.22, 0.66, uv.x))
             * smoothstep(-0.05, 0.30, uv.y)
             * (1.0 - smoothstep(0.62, 1.15, uv.y));
  mask *= mask * (2.0 - mask);                  // long, soft toe

  if (mask > 0.0) {
    float t = time * 0.11;
    vec2 q = (uv - 0.5) * vec2(res.x / res.y, 1.0) * 1.12;
    float pitch = 0.22 + look.y * 0.035, yaw = look.x * 0.05;
    float cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw);
    vec3 d = vec3(q.x, q.y * cp + sp, cp - q.y * sp);
    d = vec3(d.x * cy + d.z * sy, d.y, d.z * cy - d.x * sy);
    vec2 slope = d.xy / max(d.z, 0.2);          // travel per unit of depth
    vec2 eye = look * vec2(0.22, 0.10);         // a small step sideways: real parallax

    // thin overcast, drifting; it both hides and scatters
    vec2 v = slope * vec2(1.3, 2.6) + vec2(t * 0.25, 0.0);
    float veil = noise(v) * 0.6 + noise(v * 2.1 + 7.3) * 0.28 + noise(v * 4.3 - t * 0.2) * 0.12;

    vec3 thin = vec3(0.10, 0.14, 0.07);
    vec3 gain = vec3(1.0, 0.55, 0.30);
    vec3 beam = vec3(0.0);
    float haze = 0.0, warm = 0.0;

    float z0 = 2.2;
    vec3 s0 = sheets(vec2(eye.x + slope.x * z0, z0), t);
    for (int i = 0; i < STEPS; i++) {
      float z1 = z0 * 1.056;
      vec3 s1 = sheets(vec2(eye.x + slope.x * z1, z1), t);
      vec3 ds = s1 - s0;
      vec3 sg = mix(vec3(-1.0), vec3(1.0), step(0.0, ds));
      // where in the slice it is crossed; eases to the middle when the ray runs along the sheet
      vec3 at = clamp(0.5 - 0.5 * (s0 + s1) * ds / (ds * ds + 2.0 * thin * thin), 0.0, 1.0);
      ds = sg * max(abs(ds), 4e-3);
      vec3 w = (primitive((s0 + ds) / thin) - primitive(s0 / thin)) / ds * thin * (z1 - z0);

      for (int k = 0; k < 3; k++) {
        // the offset trims the faint tails, which keeps most slices free of noise calls
        float a = w[k] * gain[k] / thin[k] - 0.012;
        if (a <= 0.0) continue;
        float z = mix(z0, z1, at[k]);
        a *= smoothstep(2.2, 3.4, z) * (1.0 - smoothstep(9.0, 10.0, z));
        vec2 p = eye + slope * z;               // x and height at the crossing
        float id = float(k) * 17.0;
        float u = p.x + 0.35 * z;
        float hem = 1.55 + 0.22 * sin(p.x * 0.9 + t + id);
        float h = p.y - hem;
        float r1 = noise(vec2(u * 5.0 + id, t * 1.1));
        float r2 = noise(vec2(u * 15.0 - id, t * 1.6 + 5.0));
        float patchy = noise(vec2(u * 0.9 - t * 0.6, id + t * 0.4));
        float ray = 0.14 + 1.3 * r1 * r1 + 0.8 * r1 * r2;
        float tall = 0.45 + 1.7 * r1 * patchy + 0.8 * patchy;
        float up = max(h, 0.0);
        float body = smoothstep(-0.02, 0.26, h) * exp(-up / tall) * ray;
        float foot = smoothstep(-0.10, 0.05, h) * exp(-up * 9.0);
        float amt = a * (0.25 + 1.1 * patchy);
        vec3 tint = mix(ICE, BLUE, smoothstep(0.0, 0.45, up));
        tint = mix(tint, NAVY, smoothstep(0.5, 2.2, up));
        float gold = amt * foot * (0.2 + ray) * 0.62 * smoothstep(0.30, 0.85, patchy);
        warm += gold;
        beam += amt * tint * body + GOLD * gold;
      }
      // the same sheets seen through cloud: wide, soft, no rays
      float zm = 0.5 * (z0 + z1), hm = eye.y + slope.y * zm - 1.95;
      vec3 b = 0.5 * (s0 + s1) / 0.8;
      haze += dot(gain, 1.0 / (1.0 + b * b * b * b)) * (z1 - z0) * exp(-hm * hm * 1.1);
      z0 = z1;
      s0 = s1;
    }

    // blue hour: light pooled low on the right
    vec2 g = (uv - vec2(0.86, 0.24)) * vec2(1.5, 2.0);
    vec3 sky = vec3(0.0012, 0.0105, 0.031) * exp(-dot(g, g) * 2.2) * (0.6 + 0.8 * veil)
             + vec3(0.0008, 0.0035, 0.013);

    beam *= mix(1.0, 0.45, veil) * 0.62;
    beam /= 1.0 + 0.9 * max(beam.r, max(beam.g, beam.b)); // folds glow, never clip
    sky += vec3(0.0015, 0.014, 0.050) * haze * (0.15 + veil * veil) * 0.42;
    c = sky / (1.0 + 5.0 * warm) + beam; // warm light over blue would turn mauve
  }

  o = vec4(PAGE + c * mask * (1.0 - 0.8 * clamp(calm, 0.0, 1.0)), 1.0);
}
`;
