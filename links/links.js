const $ = s => document.querySelector(s);

/* ---------- EKHO glow ----------
   Copied as-is from the main site's script.js (mountEkhoGlow) so this
   standalone page gets the identical hero without loading the rest of
   the site's JS (content fetching, nav routing, etc. — none of which
   this page uses).
   EKHO glow: molten orange light moving behind vertical fluted glass.
   No libraries, no image files. Usage: const stop = mountEkhoGlow(canvasElement);
*/
function mountEkhoGlow(canvas, options) {
  const SETTINGS = Object.assign({
    speed: 1.0,        // 1 = as designed, 0.5 = half speed
    drift: 1.0,        // how far the light bends and sways
    pulse: 1.0,        // how strongly brightness travels along the shape
    brightness: 1.0,
    mouse: 1.0,        // how much the light reacts to the cursor, 0 = off
    ribs: 69,          // glass ribs across the original 3:4 artwork
    refraction: 1.0,   // length of the sawtooth edges
    maxPixelRatio: 2
  }, options);

  // Each row: centre x, centre y, radius x, radius y, rotation, brightness.
  // Units are artwork widths (the artwork is 1 wide and 1.333 tall). These values were
  // fitted to the original picture, so treat them as data and do not hand-edit them.
  const LIGHTS = new Float32Array([
      0.582, 0.176, 0.114, 0.110, 0.229, 0.214,
      0.299, 0.178, 0.130, 0.038, -0.745, 0.169,
      0.246, 0.180, 0.093, 0.191, 0.538, 0.061,
      0.382, 0.180, 0.095, 0.030, -0.223, 0.529,
      0.486, 0.186, 0.089, 0.057, 0.138, 1.396,
      0.632, 0.254, 0.070, 0.048, 0.374, 0.973,
      0.767, 0.269, 0.076, 0.223, 0.640, 0.092,
      0.709, 0.275, 0.069, 0.036, 0.758, 1.094,
      0.561, 0.310, 0.049, 0.038, -0.040, 0.244,
      0.801, 0.332, 0.051, 0.129, -0.515, 0.362,
      0.348, 0.349, 0.065, 0.122, 0.465, 0.217,
      0.525, 0.370, 0.080, 0.085, 0.054, 1.098,
      0.469, 0.385, 0.025, 0.101, 0.311, 0.438,
      0.671, 0.404, 0.086, 0.072, 0.140, 0.066,
      0.466, 0.484, 0.089, 0.077, -0.247, 1.019,
      0.274, 0.493, 0.055, 0.082, 0.594, 0.513,
      0.524, 0.514, 0.162, 0.124, 0.081, 0.218,
      0.443, 0.554, 0.031, 0.055, 0.228, 0.730,
      0.826, 0.571, 0.066, 0.116, -0.406, 0.113,
      0.184, 0.608, 0.059, 0.074, 0.417, 0.649,
      0.144, 0.652, 0.041, 0.101, 0.402, 0.895,
      0.234, 0.675, 0.240, 0.161, -0.097, 0.116,
      0.428, 0.747, 0.033, 0.065, 0.076, 0.788,
      0.090, 0.750, 0.088, 0.067, -0.143, 0.218,
      1.370, 0.772, 0.110, 0.048, -0.620, 0.170,
      0.825, 0.787, 0.102, 0.109, 0.476, 0.110,
      0.447, 0.820, 0.068, 0.080, -0.004, 0.926,
      0.096, 0.829, 0.050, 0.103, 0.200, 0.148,
      0.500, 0.841, 0.140, 0.134, -0.005, 0.380,
      0.710, 0.845, 0.114, 0.051, 0.625, 0.252,
      1.230, 0.872, 0.100, 0.048, -0.620, 0.270,
      0.540, 0.919, 0.083, 0.079, 0.034, 0.822,
      -0.055, 0.925, 0.085, 0.052, -0.950, 0.240,
      0.335, 0.958, 0.042, 0.100, 0.642, 0.232,
      1.100, 0.965, 0.095, 0.050, -0.620, 0.360,
      0.600, 0.983, 0.050, 0.061, -0.500, 0.881,
      0.644, 1.034, 0.058, 0.048, -0.048, 0.856,
      -0.160, 1.035, 0.100, 0.050, -0.720, 0.190,
      0.970, 1.047, 0.058, 0.090, 0.784, 0.389,
      0.905, 1.071, 0.108, 0.134, 0.036, 0.250,
      0.476, 1.076, 0.307, 0.104, 0.314, 0.078,
      0.680, 1.076, 0.056, 0.034, 0.256, 1.049,
      0.736, 1.121, 0.048, 0.031, 0.403, 0.949,
      0.878, 1.125, 0.045, 0.082, 0.902, 0.688,
      -0.300, 1.130, 0.110, 0.050, -0.520, 0.120,
      0.718, 1.166, 0.055, 0.026, -0.176, 0.622,
      0.801, 1.169, 0.054, 0.081, -0.172, 0.349,
      0.670, 1.171, 0.128, 0.025, -0.248, 0.543,
      0.197, 1.187, 0.077, 0.130, -0.743, 0.113,
      0.562, 1.213, 0.253, 0.061, -0.256, 0.225
  ]);
  const COUNT = LIGHTS.length / 6;

  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return function () {};   // very old browser: the black background stays

  const VERT = `#version 300 es
  void main() {
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }`;

  const LIGHT_FRAG = `#version 300 es
  precision highp float;
  uniform vec2 uSize, uView;
  uniform float uTime, uDrift, uPulse, uNear, uStretch;
  uniform vec2 uMouse, uDrag;
  uniform vec4 uA[${COUNT}];   // centre, 1/radius
  uniform vec3 uB[${COUNT}];   // cos, sin, brightness
  out vec4 outColor;
  void main() {
    vec2 uv = gl_FragCoord.xy / uSize;
    vec2 p = vec2(0.5, 0.6667) + (vec2(uv.x, 1.0 - uv.y) - 0.5) * uView;
    float t = uTime;

    // Slow bend. The whole shape flexes as one ribbon.
    vec2 w;
    w.x = 0.050 * sin(p.y * 3.1 + t * 0.43 + 0.9 * sin(p.x * 2.3 - t * 0.21))
        + 0.022 * sin(p.y * 7.3 - t * 0.61 + p.x * 3.0);
    w.y = 0.042 * sin(p.x * 3.7 - t * 0.37 + 0.8 * sin(p.y * 2.1 + t * 0.19))
        + 0.016 * sin(p.x * 8.1 + t * 0.53 - p.y * 2.0);
    // Hold the dark gap behind the title steady.
    float gap = exp(-pow((p.y - 0.645) / 0.13, 2.0));
    w.y *= 1.0 - 0.65 * gap;
    vec2 q = p + w * uDrift;

    // Cursor: light close to it is drawn in, trails its movement, and warms a little.
    vec2 m = p - uMouse;
    float near = uNear * exp(-dot(m * vec2(uStretch, 1.0), m * vec2(uStretch, 1.0)) / 0.048);
    q += (m * 0.36 - uDrag) * near;

    float e = 0.0;
    for (int i = 0; i < ${COUNT}; i++) {
      vec2 d = q - uA[i].xy;
      vec2 r = vec2(uB[i].x * d.x + uB[i].y * d.y, -uB[i].y * d.x + uB[i].x * d.y) * uA[i].zw;
      e += uB[i].z * exp(-dot(r, r));
    }

    // Brightness travelling down through the shape.
    float wave = 0.24 * sin(q.y * 6.2 + q.x * 2.4 - t * 0.83)
               + 0.14 * sin(q.x * 7.0 - q.y * 2.2 + t * 0.57);
    e *= 1.0 + wave * uPulse;
    e = e * (1.0 + 0.38 * near) + 0.19 * near;
    outColor = vec4(sqrt(clamp(e, 0.0, 2.0) * 0.5), 0.0, 0.0, 1.0);
  }`;

  const GLASS_FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D uLight;
  uniform vec2 uSize, uView;
  uniform float uRibs, uRefraction, uBrightness, uSeed;
  out vec4 outColor;
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float hash2(vec2 p) { vec3 a = fract(p.xyx * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }

  float lightAt(float x, float y) {          // artwork units
    vec2 uv = (vec2(x, y) - vec2(0.5, 0.6667)) / uView;
    float s = texture(uLight, vec2(uv.x, -uv.y) + 0.5).r;
    return s * s * 2.0;
  }

  float throughGlass(float x, float y) {
    float c = x * uRibs;
    float id = floor(c);
    float u = (c - id) * 2.0 - 1.0;          // -1 left edge of rib, +1 right edge
    float k = mix(0.75, 1.25, hash(id + 400.0));
    // Sideways bend: gentle in the middle of a rib, extreme at its edges.
    float bend = 0.8 * u + 1.15 * k * u * pow(abs(u), 1.5) / sqrt(1.06 - u * u);
    // Vertical smear, also strongest at the edges.
    float smear = 2.7 * k * pow(abs(u), 1.3);
    // Fine streaks inside each rib, so the glass looks cast and not computed.
    float ph = hash(id + 30.0) * 6.283;
    float streak = sin(u * 7.0 + ph) * 0.6 + sin(u * 13.0 - ph * 2.0) * 0.4;
    bend += 0.45 * streak;
    smear *= 1.0 + 0.40 * streak;
    float r = uRefraction / uRibs;
    float a = lightAt(x + bend * r, y + smear * r);
    float b = lightAt(x + bend * r, y - smear * r);
    float m = lightAt(x + bend * r, y);
    float e = mix(0.3 * (a + b) + 0.4 * m, max(max(a, b), m), 0.30);
    e *= 1.0 - 0.10 * smoothstep(0.86, 1.0, abs(u));        // groove between ribs
    e *= mix(0.94, 1.06, hash(id + 90.0));
    return e;
  }

  vec3 molten(float e) {                     // black, deep red, orange, amber
    e = e / pow(1.0 + pow(e / 1.6, 8.0), 0.125);            // soft ceiling
    float g = 0.175 * pow(e, 1.8);
    float h = e - 1.0;
    float m = 0.5 * (g + h + sqrt((g - h) * (g - h) + 0.004));
    return vec3(min(e - m, 1.0), m, 0.004 + 0.008 * e);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / uSize;
    float px = uView.x / uSize.x;
    float x = 0.5 + (uv.x - 0.5) * uView.x;
    float y = 0.6667 + (0.5 - uv.y) * uView.y;
    float e = 0.0;
    for (int i = 0; i < 4; i++) e += throughGlass(x + (float(i) - 1.5) * 0.25 * px, y);
    vec3 col = molten(e * 0.25 * uBrightness);
    // Fine noise so the dark fades do not show bands.
    float n = hash2(gl_FragCoord.xy + uSeed) + hash2(gl_FragCoord.yx + uSeed + 17.0) - 1.0;
    outColor = vec4(col + n / 255.0, 1.0);
  }`;

  function program(fragment) {
    const pr = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fragment]].forEach(function (s) {
      const sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(pr, sh);
    });
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    const u = {};
    const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(pr, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(pr, a); }
    return { pr: pr, u: u };
  }

  let light, glass, tex, fbo, lw = 0, lh = 0, view = [1, 1.3333];

  function setup() {
    const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    light = program(LIGHT_FRAG);
    glass = program(GLASS_FRAG);
    gl.bindVertexArray(gl.createVertexArray());

    const a = new Float32Array(COUNT * 4), b = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const o = i * 6;
      a.set([LIGHTS[o], LIGHTS[o + 1], 1 / LIGHTS[o + 2], 1 / LIGHTS[o + 3]], i * 4);
      b.set([Math.cos(LIGHTS[o + 4]), Math.sin(LIGHTS[o + 4]), LIGHTS[o + 5]], i * 3);
    }
    gl.useProgram(light.pr);
    gl.uniform4fv(light.u.uA, a);
    gl.uniform3fv(light.u.uB, b);

    tex = gl.createTexture(); fbo = gl.createFramebuffer();
    setup.format = half ? [gl.RGBA16F, gl.HALF_FLOAT] : [gl.RGBA8, gl.UNSIGNED_BYTE];
    lw = lh = 0;
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, SETTINGS.maxPixelRatio);
    const w = Math.max(1, Math.round(box.width * dpr)), h = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // Fit the artwork to any screen: spreads out on wide screens, narrows on phones.
    const k = (w / h) / 0.75;
    view = [Math.pow(k, 0.43), 1.3333 * Math.pow(Math.max(k, 1), -0.10)];
    const nw = 288, nh = Math.max(96, Math.min(512, Math.round(nw * view[1] / view[0])));
    if (nw !== lw || nh !== lh) {
      lw = nw; lh = nh;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, setup.format[0], lw, lh, 0, gl.RGBA, setup.format[1], null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
       [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
        .forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
  }

  // Cursor, in artwork units. x/y follow the real position (tx/ty) with a soft lag, and
  // the lag itself (dx/dy) is what pulls the light along. Touch input is ignored.
  const mouse = { x: 0.5, y: 0.6667, tx: 0.5, ty: 0.6667, dx: 0, dy: 0, near: 0, over: false };
  function onMove(e) {
    if (e.pointerType === 'touch') return;
    const b = canvas.getBoundingClientRect();
    const u = (e.clientX - b.left) / b.width, v = (e.clientY - b.top) / b.height;
    mouse.over = u >= 0 && u <= 1 && v >= 0 && v <= 1;
    if (!mouse.over) return;
    mouse.tx = 0.5 + (u - 0.5) * view[0];
    mouse.ty = 0.6667 + (v - 0.5) * view[1];
    if (mouse.near < 0.02) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
  }
  function onLeave() { mouse.over = false; }
  function moveMouse(dt) {
    const follow = 1 - Math.exp(-dt * 4.0);
    mouse.x += (mouse.tx - mouse.x) * follow;
    mouse.y += (mouse.ty - mouse.y) * follow;
    mouse.near += ((mouse.over ? 1 : 0) - mouse.near) * (1 - Math.exp(-dt * 2.2));
    const lx = mouse.tx - mouse.x, ly = mouse.ty - mouse.y;
    const limit = 0.95 / (1 + Math.hypot(lx, ly) / 0.14);   // quick flicks stay gentle
    mouse.dx = lx * limit; mouse.dy = ly * limit;
  }

  function draw(t) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, lw, lh);
    gl.useProgram(light.pr);
    gl.uniform2f(light.u.uSize, lw, lh);
    gl.uniform2f(light.u.uView, view[0], view[1]);
    gl.uniform1f(light.u.uTime, t);
    gl.uniform1f(light.u.uDrift, SETTINGS.drift);
    gl.uniform1f(light.u.uPulse, SETTINGS.pulse);
    gl.uniform1f(light.u.uStretch, (canvas.width / view[0]) / (canvas.height / view[1]));
    gl.uniform1f(light.u.uNear, mouse.near * SETTINGS.mouse);
    gl.uniform2f(light.u.uMouse, mouse.x, mouse.y);
    gl.uniform2f(light.u.uDrag, mouse.dx, mouse.dy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(glass.pr);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(glass.u.uSize, canvas.width, canvas.height);
    gl.uniform2f(glass.u.uView, view[0], view[1]);
    gl.uniform1f(glass.u.uRibs, SETTINGS.ribs);
    gl.uniform1f(glass.u.uRefraction, SETTINGS.refraction);
    gl.uniform1f(glass.u.uBrightness, SETTINGS.brightness);
    gl.uniform1f(glass.u.uSeed, (t * 60) % 251);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Clock: only advances while the canvas is on screen and the tab is visible.
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let time = 0, last = 0, raf = 0, onScreen = true, dead = false;
  function frame(now) {
    raf = 0;
    if (dead || gl.isContextLost()) return;
    const dt = last ? Math.min(now - last, 100) / 1000 : 0;
    time += dt * SETTINGS.speed;
    moveMouse(dt);
    last = now;
    draw(time);
    if (!still.matches && onScreen && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() { last = 0; if (!raf && !dead) raf = requestAnimationFrame(frame); }

  setup(); resize(); wake();
  const ro = new ResizeObserver(function () { resize(); wake(); }); ro.observe(canvas);
  const io = new IntersectionObserver(function (e) { onScreen = e[e.length - 1].isIntersecting; if (onScreen) wake(); }); io.observe(canvas);
  const lost = function (e) { e.preventDefault(); };
  const restored = function () { setup(); resize(); wake(); };
  window.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', wake);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);

  const stop = function () {
    dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
    window.removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', wake);
    still.removeEventListener('change', wake);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
  };
  stop.drawAt = function (t) { cancelAnimationFrame(raf); raf = 0; dead = true; resize(); draw(t); };  // draws one exact moment
  stop.settings = SETTINGS;
  return stop;
}

mountEkhoGlow($("#flutes"));
$("#year").textContent = new Date().getFullYear();
