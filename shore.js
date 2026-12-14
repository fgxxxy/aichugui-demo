(function () {
  "use strict";
  const nav = document.querySelector(".sidebar");
  const brand = document.querySelector(".brand");
  const views = document.querySelector(".content-wrap");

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
