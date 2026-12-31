(() => {
  const stage = document.querySelector(".model");
  const canvas = stage.querySelector("canvas");
  const poster = stage.querySelector(".poster");
  const controls = document.querySelector(".model-controls");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  // Label melingkar dengan sambungan di tengah sisi belakang kaleng.
  function drawLabel() {
    const label = document.createElement("canvas");
    const width = label.width = 2304;
    const height = label.height = 1024;
    const ctx = label.getContext("2d");
    const gold = "#edba78";
    const ivory = "#fff0da";
    const serif = '"Cormorant Garamond", Georgia, serif';
    const sans = '"DM Sans", sans-serif';
    ctx.textAlign = "center";

    const ground = ctx.createLinearGradient(0, 0, 0, height);
    ground.addColorStop(0, "#221713");
    ground.addColorStop(.65, "#452719");
    ground.addColorStop(1, "#a04d27");
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);
    ctx.translate(width / 2, 0);

    // Matahari dan lapisan pegunungan di bawah tipografi.
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.arc(0, 795, 128, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = "#edba7890";
    ctx.lineWidth = 2;
    for (let i = 0; i <= 40; i++) {
      const angle = Math.PI * i / 40;
      const dx = Math.cos(angle);
      const dy = -Math.sin(angle);
      const radius = i % 2 === 0 ? 207 : 182;
      ctx.beginPath();
      ctx.moveTo(141 * dx, 795 + 141 * dy);
      ctx.lineTo(radius * dx, 795 + radius * dy);
      ctx.stroke();
    }

    ["#c16d3d", "#864023", "#59291b", "#321d16", "#1c1511"].forEach((color, layer) => {
      ctx.beginPath();
      ctx.moveTo(-width / 2, height);
      for (let x = -width / 2; x <= width / 2; x += 2) {
        const t = x * 2 * Math.PI / width;
        const y = 748 + layer * 48 + 30 * Math.cos(5 * t + layer * 2)
          + 33 * Math.sin(3 * t + layer * 7) + 11 * Math.sin(17 * t + layer)
          + 8 * Math.sin(33 * t + layer * 3) + 3 * Math.cos(95 * t);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width / 2, height);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.stroke();
    });

    function print(text, y, font, color = gold) {
      ctx.fillStyle = color;
      ctx.font = font;
      ctx.fillText(text, 0, y);
    }
    print("K E D A I   K O P I   B A N D U N G", 121, "600 24px " + sans);
    print("Kenangan", 275, "600 132px " + serif, ivory);
    print("Senja", 401, "italic 600 146px " + serif);
    print("S E N J A   B L E N D", 520, "600 34px " + sans, ivory);
    print("1 0 0   g", 975, "600 26px " + sans, ivory);
    ctx.fillStyle = gold;
    for (const y of [32, 997]) ctx.fillRect(-width / 2, y, width, 4);
    for (const x of [-width / 2, width / 2]) {
      ctx.save();
      ctx.translate(x, 0);
      print("Senja Blend", 243, "italic 600 90px " + serif);
      print("B I J I   K O P I   S A N G R A I", 330, "600 24px " + sans, ivory);
      print("Cokelat  ·  Karamel", 450, "600 50px " + serif, ivory);
      print("Medium roast", 520, "500 33px " + sans);
      print("Simpan di tempat sejuk dan kering.", 610, "400 28px " + sans, ivory);
      ctx.restore();
    }

    // Grain deterministik agar detail kertas tidak berubah setiap bingkai.
    const pixels = ctx.getImageData(0, 0, width, height);
    let seed = 71;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const delta = (seed / 4294967296 - .5) * 20;
      for (let c = 0; c < 3; c++) pixels.data[i + c] += delta;
    }
    ctx.putImageData(pixels, 0, 0);
    return label;
  }

  function makeTin(T) {
    const tin = new T.Group();
    const label = new T.CanvasTexture(drawLabel());
    label.colorSpace = T.SRGBColorSpace;
    label.anisotropy = 4;
    const paper = new T.MeshStandardMaterial({ map: label, roughness: .78 });
    const brass = new T.MeshStandardMaterial({ color: 0xcd904c, metalness: .58, roughness: .32 });
    const enamel = new T.MeshStandardMaterial({ color: 0x2b211d, metalness: .25, roughness: .35 });
    function cylinder(radius, height, y, material, open = false) {
      const geometry = new T.CylinderGeometry(radius, radius, height, 96, 1, open, -Math.PI);
      const part = new T.Mesh(geometry, material);
      part.position.y = y;
      tin.add(part);
    }
    function lip(radius, thickness, y, material) {
      const ring = new T.Mesh(new T.TorusGeometry(radius, thickness, 12, 96), material);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      tin.add(ring);
    }
    cylinder(1, 2.74, 0, paper, true);
    cylinder(1.015, .085, -1.385, enamel);
    cylinder(1.025, .19, 1.46, enamel);
    cylinder(.975, .03, 1.558, enamel);
    lip(1.005, .023, -1.404, brass);
    lip(1.012, .018, 1.373, brass);
    lip(1.005, .026, 1.546, brass);
    lip(.89, .014, 1.576, brass);
    return tin;
  }

  function showModel(active) {
    poster.hidden = active;
    canvas.hidden = !active;
    controls.hidden = !active;
  }

  function makeBeans(T) {
    // Bentuk alur melengkung pada sisi datar setiap biji.
    const geometry = new T.SphereGeometry(1, 80, 36);
    const positions = geometry.attributes.position;
    const colors = [];
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      const groove = Math.exp(-75 * (x - .085 * Math.sin(4 * y)) ** 2) * Math.max(0,z);
      const grain = Math.sin(52*x + 19*y) * Math.cos(47*z - 21*y);
      const shade = (1 - groove * .9) * (1 + .19 * grain);
      colors.push(.17 * shade, .052 * shade, .018 * shade);
      positions.setXYZ(i, .72*x, y, (z>0 ? z*.46 : z*.67) - groove*.39 + grain*.018);
    }
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const material = new T.MeshStandardMaterial({ vertexColors:true, roughness:.56 });
    const group = new T.Group();
    for (const [x,y,z,size,turn] of [[-1.5,1.04,.3,.24,-.85],[1.48,.63,-.25,.20,.68],
      [-1.55,-.48,-.5,.15,.6],[1.56,-.9,.36,.25,-.55],[-1.36,-1.16,.15,.12,-.46]]) {
      const bean = new T.Mesh(geometry,material);
      bean.position.set(x,y,z);
      bean.scale.setScalar(size);
      bean.rotation.z=turn;
      bean.userData.baseY = y;
      group.add(bean);
    }
    return group;
  }

  function mount(T, context) {
    const renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(27, 1, .1, 40);
    const tin = makeTin(T);
    const beans = makeBeans(T);
    scene.add(tin, beans, new T.HemisphereLight(0xfff4e1, 0xffe1b9, 1.4));
    function light(color, intensity, x, y, z) {
      const source = new T.DirectionalLight(color, intensity);
      source.position.set(x, y, z);
      scene.add(source);
    }
    light(0xffecd8, 2.1, -4, 4, 5);
    light(0xffbf77, 4.5, 3, 2, -2);
    light(0xfff8ed, .68, 4, 1, 4);

    const timer = new T.Timer();
    timer.connect(document);
    const events = new AbortController();
    const options = { signal: events.signal };
    let visible = false;
    let ready = false;
    let frame = 0;
    let elapsed = 0;
    let target = 0;
    let angle = motion.matches ? 0 : -1.25;
    let drag = null;
    let interacted = false;
    let scrollAngle = 0;
    let mouseX = 0, mouseY = 0;

    // Hadapkan label ke depan saat kemasan mencapai tengah layar.
    function followScroll() {
      if (!visible || interacted || motion.matches) return;
      const bounds = stage.getBoundingClientRect();
      const distance = (window.innerHeight - bounds.height) / 2 - bounds.top;
      scrollAngle = T.MathUtils.clamp(distance / window.innerHeight, -.55, .55) * 3.2;
    }

    function schedule() {
      if (!frame && visible && ready && !document.hidden) frame = requestAnimationFrame(render);
    }

    function render(time) {
      frame = 0;
      if (!visible || !ready || document.hidden) return;
      timer.update(time);
      const dt = Math.min(.05, timer.getDelta());
      if (!motion.matches) elapsed += dt;
      const floating = !motion.matches && !interacted;
      const goal = floating ? scrollAngle + .14 * Math.sin(elapsed * .9) : target;
      angle = motion.matches || drag ? goal : T.MathUtils.damp(angle, goal, 7, dt);
      tin.rotation.set(.12, angle, -.075 + (floating ? .035 * Math.sin(elapsed) : 0), "ZXY");
      tin.position.y = -.055 + (floating ? .065 * Math.sin(elapsed * 1.45) : 0);
      beans.position.x = motion.matches ? 0 : T.MathUtils.damp(beans.position.x, mouseX * .13, 5, dt);
      beans.position.y = motion.matches ? 0 : T.MathUtils.damp(beans.position.y, mouseY * .17, 5, dt);
      beans.children.forEach((bean,i)=>{
        const phase = elapsed * (1.05 + i*.15) + i*2;
        bean.position.y = bean.userData.baseY + (motion.matches ? 0 : Math.sin(phase)*.105);
        bean.rotation.y = Math.cos(phase*.67)*.65 + beans.position.x*3;
        bean.rotation.x = Math.sin(phase*.8)*.31;
      });
      renderer.render(scene, camera);
      if (canvas.hidden) showModel(true);
      if (!motion.matches) schedule();
    }

    function fit() {
      const { clientWidth: width, clientHeight: height } = stage;
      ready = width > 0 && height > 0;
      if (!ready) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = Math.max(8.3, 8.35 / camera.aspect);
      camera.updateProjectionMatrix();
      followScroll();
      schedule();
    }

    const resize = new ResizeObserver(fit);
    resize.observe(stage);
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        followScroll();
        timer.reset();
        schedule();
      }
    });
    view.observe(stage);
    window.addEventListener("scroll", followScroll, { ...options, passive: true });
    window.addEventListener("resize", followScroll, options);
    document.addEventListener("visibilitychange", schedule, options);
    motion.addEventListener("change", () => {
      followScroll();
      schedule();
    }, options);
    canvas.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      interacted = true;
      drag = { id: event.pointerId, x: event.clientX, start: angle };
      target = angle;
      canvas.setPointerCapture(event.pointerId);
    }, options);
    canvas.addEventListener("pointermove", (event) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = 2*(event.clientX-rect.left)/rect.width-1;
      mouseY = 1-2*(event.clientY-rect.top)/rect.height;
      if (drag?.id !== event.pointerId) return;
      target = drag.start + (event.clientX - drag.x) * 2 * Math.PI / stage.clientWidth;
      schedule();
    }, options);
    canvas.addEventListener("pointerleave", () => { mouseX = mouseY = 0; }, options);
    canvas.addEventListener("lostpointercapture", () => { drag = null; }, options);
    controls.addEventListener("click", (event) => {
      const button = event.target.closest("[data-turn]");
      if (!button) return;
      if (!interacted) target = angle;
      interacted = true;
      target += Number(button.dataset.turn) * Math.PI / 2;
      schedule();
    }, options);

    canvas.addEventListener("webglcontextlost", () => {
      ready = false;
      showModel(false);
    }, options);
    canvas.addEventListener("webglcontextrestored", fit, options);
    window.addEventListener("pagehide", (event) => {
      if (event.persisted) return;
      events.abort();
      view.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      timer.dispose();
      beans.children[0].geometry.dispose();
      beans.children[0].material.dispose();
      const materials = new Set();
      for (const part of tin.children) {
        part.geometry.dispose();
        materials.add(part.material);
      }
      for (const material of materials) {
        material.map?.dispose();
        material.dispose();
      }
      renderer.dispose();
    }, options);
  }

  if (!window.IntersectionObserver || !window.ResizeObserver) return;
  const preload = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    preload.disconnect();
    const context = canvas.getContext("webgl2", { antialias: true, alpha: true });
    if (!context) return;
    const script = document.createElement("script");
    script.src = "js/vendor/three.min.js";
    script.addEventListener("load", async () => {
      await document.fonts.ready;
      mount(window.THREE, context);
    });
    document.head.append(script);
  }, { rootMargin: "360px" });
  preload.observe(stage);
})();
