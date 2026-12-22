(function () {
  "use strict";
  const nav = document.querySelector(".sidebar");
  const brand = document.querySelector(".brand");
  const views = document.querySelector(".content-wrap");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const shore = document.querySelector(".shore-light");
  const chat = document.getElementById("view-chat");
  const ctx = shore.getContext("2d");
  let painting = 0, lastPaint = 0;
  let points = [];

  // Match the cropped backdrop. The skyline is at 72.8% of dusk.webp.
  function positionLights() {
    const width = shore.clientWidth, height = shore.clientHeight;
    if (!width || !height || !ctx) return;
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    shore.width = width * ratio;
    shore.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const h = Math.max(height, width / 1.75), w = h * 1.75;
    const x0 = (width - w) * (width > 700 ? .5 : .51), y0 = (height - h) / 2;
    points = [];
    let seed = 137;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 68; i++) {
      const x = random() * width, y = y0 + h * (.015 + random() * .31);
      if (y < 55 || (width < 701 && x > width * .18 && x < width * .82 && y < 170)) continue;
      points.push({ x, y, r: .45 + random() * .95, phase: i * 2.4, speed: .75 + random() * 1.3 });
    }
    for (let i = 0; i < 240; i++) {
      const distance = random() ** 2;
      const u = i < 130 ? .58 + (random() - .5) * (.12 + distance * .16) : .06 + .88 * random();
      if (distance > .13 + Math.sin(u * Math.PI) ** 2) continue;
      const x = x0 + u * w, y = y0 + (.735 + distance * .245) * h;
      if (x < 0 || x > width || y > height) continue;
      points.push({ x, y, r: 1.5 + random() * 4 + distance * 10, phase: i * 1.7,
        speed: 1 + random() * 1.6, reflection: true, gold: Math.abs(u - .57) < .08 });
    }
  }

  function paint(now) {
    painting = requestAnimationFrame(paint);
    if (now - lastPaint < 48) return;
    lastPaint = now;
    ctx.clearRect(0, 0, shore.width, shore.height);
    for (const p of points) {
      const phase = now * .001 * p.speed + p.phase;
      const light = .5 + .5 * Math.sin(phase);
      if (p.reflection) {
        ctx.fillStyle = p.gold ? "#ffdc96" : "#c5ceff";
        ctx.globalAlpha = (p.gold ? .66 : .3) * light ** 2;
        ctx.beginPath();
        ctx.ellipse(p.x + Math.cos(phase) * 4, p.y + 1.7 * Math.sin(phase * .65), p.r * (.48 + light), .8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "#ffead7";
        ctx.globalAlpha = .1 + .83 * light ** 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        if (p.r > 1.16) {
          ctx.globalAlpha *= .48 * light;
          ctx.fillRect(p.x - 3, p.y - .4, 6, .8);
          ctx.fillRect(p.x - .4, p.y - 4, .8, 8);
        }
      }
    }
  }

  function syncLights() {
    cancelAnimationFrame(painting);
    if (ctx && !reduced.matches && !document.hidden && chat.classList.contains("active")) {
      positionLights();
      painting = requestAnimationFrame(paint);
    }
  }
  new ResizeObserver(syncLights).observe(shore);
  reduced.addEventListener("change", syncLights);
  document.addEventListener("visibilitychange", syncLights);

  brand.addEventListener("click", event => event.preventDefault());
  function trackView() {
    const view = views.querySelector(".view.active");
    if (!view) return;
    const name = view.id.slice(5);
    nav.querySelectorAll(".nav-item").forEach(button => {
      const active = button.dataset.view === name || (button.dataset.view === "home" && ["ritual","handoff","resources"].includes(name));
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    document.title = "爱初贵 · " + view.querySelector("h1").textContent.trim();
    syncLights();
  }
  const observer = new MutationObserver(trackView);
  views.querySelectorAll(".view").forEach(view => observer.observe(view, { attributes: true, attributeFilter: ["class"] }));
  trackView();

  // Two independent bands of surf. Audio starts only after the visitor opts in.
  const button = document.getElementById("sea-sound");
  const Context = window.AudioContext || window.webkitAudioContext;
  let sea, level;
  let stopTimer;
  function buildSurf() {
    sea = new Context();
    level = sea.createGain();
    level.gain.value = 0;
    level.connect(sea.destination);
    for (const [frequency, speed, strength] of [[440, .105, .48], [1800, .135, .14]]) {
      const buffer = sea.createBuffer(2, sea.sampleRate * 7, sea.sampleRate);
      for (let ear = 0; ear < 2; ear++) {
        const channel = buffer.getChannelData(ear);
        for (let k = 0; k < channel.length; k++) channel[k] = Math.random() * 2 - 1;
      }
      const noise = sea.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = sea.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = frequency;
      filter.Q.value = -4;
      const swell = sea.createGain();
      swell.gain.value = strength;
      const tide = sea.createOscillator();
      tide.frequency.value = speed;
      const depth = sea.createGain();
      depth.gain.value = strength * .7;
      tide.connect(depth).connect(swell.gain);
      noise.connect(filter).connect(swell).connect(level);
      tide.start();
      noise.start();
    }
  }
  if (!Context) button.hidden = true;
  button.addEventListener("click", async () => {
    if (!sea) buildSurf();
    clearTimeout(stopTimer);
    const on = button.getAttribute("aria-pressed") === "false";
    button.setAttribute("aria-pressed", String(on));
    level.gain.setTargetAtTime(on ? .46 : 0, sea.currentTime, on ? .42 : .08);
    if (on) await sea.resume();
    else stopTimer = setTimeout(() => sea.suspend(), 600);
  });
  window.addEventListener("pagehide", () => {
    if (sea) sea.suspend();
    button.setAttribute("aria-pressed", "false");
  });
})();
