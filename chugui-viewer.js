(function () {
  "use strict";

  var figure = document.getElementById("chugui-stage");
  var visual = document.getElementById("chugui-visual");
  var viewer = document.getElementById("chugui-model");
  var controls = document.getElementById("chugui-controls");
  var hint = document.getElementById("chugui-hint");
  var toggle = document.getElementById("chat-avatar-toggle");
  var portrait = figure.querySelector(".chugui-fallback");
  var welcome = document.getElementById("chat-welcome");
  var stage = document.getElementById("chat-stage");
  var chat = document.getElementById("view-chat");

  toggle.addEventListener("click", function () {
    visual.hidden = !visual.hidden;
    hint.hidden = visual.hidden || viewer.hidden;
    toggle.setAttribute("aria-expanded", String(!visual.hidden));
    toggle.title = visual.hidden ? "显示形象" : "隐藏形象";
    toggle.setAttribute("aria-label", toggle.title);
    if (typeof wake === "function") wake();
  });

  if (!window.ChuguiVrm) return;

  var T = window.ChuguiVrm.THREE;
  var renderer;
  try {
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  } catch (_) {
    return;
  }
  renderer.setPixelRatio(Math.min(2, Math.max(1.4, window.devicePixelRatio || 1)));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.setAttribute("aria-hidden", "true");
  viewer.appendChild(renderer.domElement);

  var scene = new T.Scene();
  var camera = new T.PerspectiveCamera(33, 1, 0.05, 30);
  var model = new T.Group();
  var avatar = null;
  var head = null;
  var headY = 0;
  var ready = false;
  var wake = null;
  scene.add(model);
  scene.add(new T.HemisphereLight(0xffe9df, 0x554578, 0.76));

  var key = new T.DirectionalLight(0xffd1b1, 1.38);
  key.position.set(-3.2, 4.3, 5);
  scene.add(key);
  var fill = new T.DirectionalLight(0xa4baff, 0.68);
  fill.position.set(3.2, 1.3, 4);
  scene.add(fill);
  var rim = new T.DirectionalLight(0xffb17d, 3.15);
  rim.position.set(-3.8, 2.1, -4);
  scene.add(rim);

  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var defaultYaw = -0.21;
  var targetYaw = defaultYaw;
  var pointer = null;
  var frame = 0;
  var lastFrame = 0;
  var nextBlink = 0;
  var syllable = 0;
  var torso, leftArm, rightArm, elbow, wrist;
  var cues = {};
  var eventStep = Math.PI / 6;
  var topicYaws = { relationship: -.35, practice: .32, pressure: .53 };

  function rest() { cues = {}; }
  function cue(name) {
    if (name === "reset" || motion.matches || !chat.classList.contains("active")) {
      rest();
      return;
    }
    var now = performance.now();
    if (name === "input") {
      // Sustain a listening pose while typing instead of nodding at every keystroke.
      if (!cues.input || now - cues.lastInput > 1950) cues.input = now;
      cues.lastInput = now;
    } else if (name === "send") {
      cues.lastInput = Math.min(cues.lastInput || 0, now - 1280);
      cues.send = now;
      cues.reply = 0;
      reset();
    } else if (name === "reply") {
      // Local replies are synchronous. Let the first nod finish without delaying the text.
      cues.reply = Math.max(now, (cues.send || -1000) + 500);
    } else if (name === "tap" && (!cues.tap || now - cues.tap > 1850)) {
      reset();
      cues.tap = now;
    }
    wake();
  }

  stage.addEventListener("chugui-cue", function (event) { cue(event.detail); });

  function ease(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }

  function gesture(now, start, rise, hold, fall) {
    if (!start) return 0;
    var elapsed = now - start;
    return ease(elapsed / rise) * (1 - ease((elapsed - rise - hold) / fall));
  }

  function render() { if (ready) renderer.render(scene, camera); }

  function resize() {
    var width = viewer.clientWidth;
    var height = viewer.clientHeight;
    if (!ready || !width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Keep a constant waist-up framing when a reply replaces the introduction.
    camera.position.set(0, headY - .088, 1.24);
    camera.lookAt(0, camera.position.y, 0);
    camera.updateProjectionMatrix();
    render();
    wake();
  }

  function animate(now) {
    frame = 0;
    if (!ready || document.hidden || !viewer.clientHeight || !chat.classList.contains("active")) return;
    var delta = lastFrame ? Math.min((now - lastFrame) / 1000, .05) : 0;
    lastFrame = now;
    var difference = targetYaw - model.rotation.y;
    model.rotation.y += motion.matches || Math.abs(difference) < .002 ? difference : difference * .24;
    var talking = stage.dataset.state === "speaking" && !motion.matches;
    var thinking = stage.dataset.state === "thinking" && !motion.matches;
    var time = now / 1000;
    var listen = gesture(now, cues.input, 420, cues.lastInput - cues.input + 860, 670);
    var nod = gesture(now, cues.send, 275, 45, 450);
    var reply = gesture(now, cues.reply, 425, 200, 710);
    var tap = gesture(now, cues.tap, 520, 820, 510);
    var wave = tap * Math.sin((now - (cues.tap || 0)) / 106);
    var blink = 0;
    if (!motion.matches) {
      if (!nextBlink || time > nextBlink + .19) nextBlink = time + 2.8 + Math.random() * 2.9;
      if (time >= nextBlink) blink = Math.max(0, Math.sin((time - nextBlink) / .19 * Math.PI));
    }
    var phase = Math.max(0, now - syllable);
    var mouth = talking ? Math.min(.78, .16 + Math.abs(Math.sin(phase / 92)) * .59) : 0;
    avatar.expressionManager.setValue("blink", blink);
    avatar.expressionManager.setValue("aa", mouth * .78);
    avatar.expressionManager.setValue("oh", mouth * .24);
    avatar.expressionManager.setValue("happy", thinking ? 0 : .1 + tap * .49);
    avatar.expressionManager.setValue("relaxed", .03 + (thinking ? .1 : 0) + listen * .08 + reply * .15);
    var breath = motion.matches ? 0 : Math.sin(time * 1.65);
    var tilt = thinking ? .07 + Math.sin(time * 2.1) * .045 : (talking ? Math.sin(time * 2.5) * .048 : .015);
    head.rotation.x = tilt + .12 * listen + .185 * nod - .057 * reply;
    head.rotation.y = .13 - .16 * listen + .09 * reply + .065 * tap;
    head.rotation.z = (thinking ? Math.sin(time * 1.4) * .06 : -.065) + .17 * listen - .09 * reply + .18 * tap;
    model.position.y = breath * .003 - nod * .01 + reply * .005;
    if (torso) torso.rotation.set(.047 * listen + .055 * nod + .008 * breath, -.085 * listen + .09 * reply, .03 * listen - .04 * tap);
    if (leftArm) leftArm.rotation.set(-.07 * listen, 0, -1.4 + .08 * reply);
    if (rightArm) rightArm.rotation.set(-.07 * listen, .51 * tap + 1.1 * Math.sin(Math.PI * tap), 1.4 - .31 * tap - .08 * reply);
    if (elbow) elbow.rotation.z = -2.42 * tap + .085 * wave;
    if (wrist) wrist.rotation.set(-1.37 * tap, 0, -.16 * tap + .24 * wave, "ZXY");
    avatar.springBoneManager?.reset();
    avatar.update(delta);
    render();
    if (!motion.matches || model.rotation.y !== targetYaw) wake();
  }

  wake = function () {
    if (!frame && ready && !document.hidden && viewer.clientHeight && chat.classList.contains("active")) {
      frame = requestAnimationFrame(animate);
    }
  };

  function aim(yaw, direct) {
    targetYaw = yaw;
    if (motion.matches || direct) {
      model.rotation.y = targetYaw;
      render();
    } else wake();
  }

  function reset() {
    var turn = 2 * Math.PI;
    aim(Math.round((targetYaw - defaultYaw) / turn) * turn + defaultYaw);
  }

  document.getElementById("chugui-left").addEventListener("click", function () { aim(targetYaw - eventStep); });
  document.getElementById("chugui-right").addEventListener("click", function () { aim(targetYaw + eventStep); });
  document.getElementById("chugui-reset").addEventListener("click", reset);
  viewer.addEventListener("keydown", function (event) {
    if (event.key === "ArrowLeft") aim(targetYaw - eventStep);
    else if (event.key === "ArrowRight") aim(targetYaw + eventStep);
    else if (event.key === "Home") reset();
    else if (event.key === "Enter" || event.key === " ") cue("tap");
    else return;
    event.preventDefault();
  });
  viewer.addEventListener("pointerdown", function (event) {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: model.rotation.y };
    aim(pointer.yaw, true);
    viewer.setPointerCapture(event.pointerId);
    viewer.classList.add("dragging");
  });
  viewer.addEventListener("pointermove", function (event) {
    if (pointer && pointer.id === event.pointerId) {
      if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 6) pointer.moved = true;
      aim(pointer.yaw + (event.clientX - pointer.x) * 0.014, true);
    }
  });
  viewer.addEventListener("pointerup", function (event) {
    if (pointer && pointer.id === event.pointerId && !pointer.moved) cue("tap");
  });
  viewer.addEventListener("lostpointercapture", function () {
    pointer = null;
    viewer.classList.remove("dragging");
  });
  new MutationObserver(function () {
    var yaw = topicYaws[welcome.dataset.activeTopic] || defaultYaw;
    var turn = 2 * Math.PI;
    aim(Math.round((targetYaw - yaw) / turn) * turn + yaw);
  }).observe(welcome, { attributes: true, attributeFilter: ["data-active-topic"] });
  new ResizeObserver(resize).observe(viewer);
  new MutationObserver(function () { rest(); wake(); }).observe(chat, { attributes: true, attributeFilter: ["class"] });
  new MutationObserver(wake).observe(stage, { attributes: true, attributeFilter: ["data-state"] });
  stage.addEventListener("speech-boundary", function () { syllable = performance.now(); });
  document.addEventListener("visibilitychange", wake);
  motion.addEventListener("change", function () { rest(); wake(); });

  renderer.domElement.addEventListener("webglcontextlost", function (event) {
    event.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    ready = false;
    viewer.hidden = controls.hidden = hint.hidden = true;
    portrait.hidden = false;
  });
  renderer.domElement.addEventListener("webglcontextrestored", activate);

  function activate() {
    if (!avatar) return;
    ready = true;
    viewer.hidden = controls.hidden = false;
    hint.hidden = visual.hidden;
    portrait.hidden = true;
    resize();
  }

  function matchSunset(loaded) {
    loaded.scene.traverse(function (mesh) {
      if (!mesh.isMesh) return;
      var materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach(function (material) {
        if (!material.isMToonMaterial || material.isOutline) return;
        var top = material.name.includes("Tops_01");
        if (top) {
          material.color.set(0xf7e5d6);
          material.shadeColorFactor.set(0xa297bb);
          material.shadingToonyFactor = .24;
          material.shadingShiftFactor = -.22;
          material.giEqualizationFactor = .35;
        }
        if (top || /HAIR|SKIN/.test(material.name)) {
          material.parametricRimColorFactor.setRGB(.72, .27, .11);
          material.parametricRimFresnelPowerFactor = 3.5;
          material.rimLightingMixFactor = .72;
        }
      });
    });
  }

  window.ChuguiVrm.load().then(function (loaded) {
    matchSunset(loaded);
    head = loaded.humanoid.getNormalizedBoneNode("head");
    if (!head || !loaded.expressionManager) return;
    avatar = loaded;
    model.add(avatar.scene);
    headY = head.getWorldPosition(new T.Vector3()).y;
    torso = avatar.humanoid.getNormalizedBoneNode("spine");
    leftArm = avatar.humanoid.getNormalizedBoneNode("leftUpperArm");
    rightArm = avatar.humanoid.getNormalizedBoneNode("rightUpperArm");
    elbow = avatar.humanoid.getNormalizedBoneNode("rightLowerArm");
    wrist = avatar.humanoid.getNormalizedBoneNode("rightHand");
    if (leftArm) leftArm.rotation.z = -1.4;
    if (rightArm) rightArm.rotation.z = 1.4;
    model.rotation.y = defaultYaw;
    avatar.update(0);
    viewer.dataset.model = "vrm";
    activate();
  }).catch(function () {
    viewer.dataset.model = "portrait";
  });
})();
