// Satu lapisan uap untuk seluruh galeri.
const updateSteam = (() => {
  const hero = document.querySelector("#home");
  const layer = hero.querySelector(".steam");
  const canvas = layer.querySelector("canvas");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(max-width: 740px)");
  let image, cup, draw, entering;
  let visible = false;
  let frame = 0;
  let last = 0;
  let time = 0;
  let gust = 0;
  let breeze = 0;

  // Satu segitiga untuk bidang pandang. Setiap piksel menelusuri volume uap.
  function createRenderer(gl) {
    const program = gl.createProgram();
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    compile(gl.VERTEX_SHADER, `#version 300 es
      out vec2 uv;
      void main() {
        uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
        gl_Position = vec4(2.0 * uv - 1.0, 0.0, 1.0);
      }`);
    compile(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      in vec2 uv;
      uniform highp sampler3D field;
      uniform float seconds;
      uniform float wind;
      out vec4 color;

      vec3 turbulence(vec3 p) {
        return texture(field, p / 32.0).rgb * 2.0 - 1.0;
      }

      void main() {
        float h = uv.y;
        float t = seconds;
        float drift = h * (0.08 + wind + 0.058 * sin(6.0 * h - 1.55 * t));
        float x = uv.x - 0.5 - drift;
        float density = 0.0;
        // Laju naik, pelebaran, dan pusaran kecil di dalam aliran udara.
        for (int i = 0; i < 9; i++) {
          float z = (float(i) - 4.0) * 0.042;
          vec3 air = vec3(x * 5.5, (h - 0.24 * t) * 2.6, z * 3.4 + 0.14 * t);
          vec3 flow = turbulence(air);
          flow += 0.42 * turbulence(air * 2.35 + 0.72 * flow + 7.0);
          flow += 0.16 * turbulence(air * 5.9 + 1.3 * flow);
          float depth = z + flow.y * 0.045;
          float u = x * (1.0 + z * 0.35) + (0.052 + h * 0.14) * flow.x;
          float twist = z * sin(9.0 * h - 1.9 * t + flow.z);
          vec3 ribbons = vec3(u - twist * 0.55, u + 0.15 + twist, u - 0.13 + twist * 0.75);
          ribbons /= (0.013 + h * 0.022);
          float wisp = dot(exp(-ribbons * ribbons), vec3(1.0, 0.60, 0.48));
          float haze = exp(-32.0 * u * u) * 0.085;
          density += (haze + wisp) * exp(-110.0 * depth * depth) * (0.76 + 0.5 * flow.z);
        }
        float edges = 1.0 - smoothstep(0.32, 0.5, abs(uv.x - 0.5));
        float fade = smoothstep(0.0, 0.19, h) * (1.0 - smoothstep(0.43, 1.0, h));
        float opacity = (1.0 - exp(-density * 0.27)) * fade * edges;
        color = vec4(vec3(1.0, 0.88, 0.73) * opacity, opacity);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn("Shader uap tidak dapat dimuat", gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);

    // Volume acak berulang. Data dibangkitkan sekali, lalu dialirkan di GPU.
    const field = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, field);
    const bytes = new Uint8Array(32 * 32 * 32 * 3);
    let seed = 137;
    for (let i = 0; i < bytes.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      bytes[i] = seed >>> 24;
    }
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB8, 32, 32, 32, 0, gl.RGB, gl.UNSIGNED_BYTE, bytes);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const seconds = gl.getUniformLocation(program, "seconds");
    const wind = gl.getUniformLocation(program, "wind");
    return {
      render() {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform1f(seconds, time);
        gl.uniform1f(wind, breeze);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      dispose() {
        gl.deleteTexture(field);
        gl.deleteProgram(program);
      },
    };
  }

  // Samakan bidang uap dengan bagian foto yang terlihat setelah object-fit: cover.
  function place() {
    if (!cup || !image.naturalWidth) return;
    const [cx, cy, diameter] = mobile.matches ? cup.mobile : cup.desktop;
    const [px, py] = getComputedStyle(image).objectPosition.split(" ").map(parseFloat);
    const scale = Math.max(image.clientWidth / image.naturalWidth, image.clientHeight / image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    const slide = image.parentElement;
    const scenery = slide.parentElement;
    const x = scenery.offsetLeft + slide.offsetLeft + image.offsetLeft + (image.clientWidth - w) * px / 100 + cx * w;
    const y = scenery.offsetTop + slide.offsetTop + image.offsetTop + (image.clientHeight - h) * py / 100 + cy * h;
    const top = mobile.matches ? hero.querySelector(".actions").offsetTop - 12 : 0;
    const height = Math.max(1, Math.min(w * diameter * .79, y - top));
    const width = Math.min(w * diameter, height * 2);
    layer.style.left = (x - width / 2) + "px";
    layer.style.top = (y - height) + "px";
    layer.style.width = width + "px";
    layer.style.height = height + "px";
    // Batasi resolusi karena uap memiliki tepi yang lembut.
    const resolution = Math.min(1, 400 / width, 280 / height);
    const pixelsX = Math.max(1, Math.round(width * resolution));
    const pixelsY = Math.max(1, Math.round(height * resolution));
    if (canvas.width !== pixelsX) canvas.width = pixelsX;
    if (canvas.height !== pixelsY) canvas.height = pixelsY;
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now - last < 1000 / 30 - 1) return;
    const dt = Math.min((now - last) / 1000, .08);
    last = now;
    time += dt;
    gust *= Math.exp(-2.5 * dt);
    breeze += (gust - breeze) * (1 - Math.exp(-5 * dt));
    draw.render();
  }

  function sync() {
    const active = Boolean(cup && image.naturalWidth && visible && !document.hidden && !motion.matches);
    layer.classList.toggle("active", active);
    if (!active) {
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    if (draw === undefined) {
      const gl = canvas.getContext("webgl2", { alpha: true, depth: false, antialias: false });
      draw = gl && createRenderer(gl);
      layer.classList.toggle("fallback", !draw);
    }
    if (draw && !frame) frame = requestAnimationFrame(animate);
  }

  if (!window.ResizeObserver || !window.IntersectionObserver) return () => {};
  const resize = new ResizeObserver(place);
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  view.observe(layer);
  resize.observe(hero);
  resize.observe(hero.querySelector(".hero-copy"));
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  hero.addEventListener("pointermove", (event) => {
    if (!frame || event.pointerType === "touch") return;
    const bounds = layer.getBoundingClientRect();
    if (event.clientX >= bounds.left && event.clientX <= bounds.right &&
        event.clientY >= bounds.top && event.clientY <= bounds.bottom) {
      gust = Math.max(-.24, Math.min(.24, gust + event.movementX / bounds.width));
    }
  });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    draw = null;
    layer.classList.add("fallback");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    draw = undefined;
    sync();
  });
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    cancelAnimationFrame(frame);
    view.disconnect();
    resize.disconnect();
    draw?.dispose();
  });

  function refresh() {
    place();
    sync();
  }
  return (slide, surface) => {
    if (image) {
      resize.unobserve(image);
      image.removeEventListener("load", refresh);
      entering?.cancel();
      if (surface && visible && !motion.matches) {
        entering = layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: "ease-in" });
      }
    }
    cup = surface;
    image = slide.querySelector("img");
    image.addEventListener("load", refresh);
    resize.observe(image);
    refresh();
  };
})();
