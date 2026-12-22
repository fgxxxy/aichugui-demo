(function () {
  "use strict";

  var messages = [];
  var endpoint = "";
  var passcode = "";
  var pending = false;
  var controller = null;
  var requestId = 0;
  var list = document.getElementById("chat-messages");
  var input = document.getElementById("chat-input");
  var status = document.getElementById("chat-status");
  var settings = document.getElementById("chat-settings");
  var settingsButton = document.getElementById("chat-settings-toggle");
  var settingsError = document.getElementById("settings-error");
  var addressField = document.getElementById("chat-endpoint");
  var codeField = document.getElementById("chat-passcode");
  var localButton = document.getElementById("chat-local");
  var mode = document.getElementById("chat-mode");
  var privacy = document.getElementById("chat-privacy");
  var sendButton = document.getElementById("chat-send");
  var welcome = document.getElementById("chat-welcome");
  var clearButton = document.getElementById("chat-clear");
  var topicButtons = document.querySelectorAll("[data-chat-prompt]");
  var stage = document.getElementById("chat-stage");
  var activity = document.getElementById("chugui-activity");
  var voiceToggle = document.getElementById("chat-voice-toggle");
  var voicePreview = document.getElementById("chat-voice-preview");
  var speech = window.speechSynthesis;
  var activeSpeech = null;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var welcomeAnimation = null;
  var localStep = 0;
  var riskPattern = /自杀|想死|不想活|自伤|伤害自己|结束生命|家暴|被打|性侵|暴力|威胁|强迫|跟踪|控制我|kill myself|suicide|self[- ]?harm/i;

  try { endpoint = localStorage.getItem("aichugui_worker_url") || ""; } catch (error) { /* Storage may be disabled. */ }
  addressField.value = endpoint;
  input.autocomplete = "off";
  input.spellcheck = false;
  updateMode();

  function gesture(name) {
    stage.dispatchEvent(new CustomEvent("chugui-cue", { detail: name }));
  }

  function updateMode() {
    mode.textContent = passcode ? "AI 对话" : "本地引导";
    privacy.textContent = passcode ? "消息将发送给后端和 OpenAI，请勿填写身份信息。" : "内容仅留在本页，刷新即清除";
    if (localButton) localButton.hidden = !passcode;
    status.textContent = "";
  }

  function localPrompt(text) {
    if (riskPattern.test(text)) {
      localStep = 0;
      return "如果你正面临危险，请先到安全的地方，联系可信任的人陪你，并向当地紧急服务求助。在中国大陆可拨 110 或 120。这里无法提供紧急救援。";
    }
    if (localStep === 0) {
      localStep = 1;
      if (/练习|表达|怎么说|开口|沟通/.test(text)) {
        return "先试着只描述一件事，再说自己的感受。比如「昨天说好一起吃饭，临时取消时，我有点失落」。换成你的话，会怎么说？";
      }
      if (/压力|考试|作业|焦虑|好累|疲惫/.test(text)) {
        return "先放下待办清单，给自己一点时间。此刻更像是累了、担心来不及，还是有别的感受？";
      }
      if (/关系|分手|朋友|恋爱|室友|争吵|吵架/.test(text)) {
        return "先不猜对方怎么想。回到最近一次让你在意的相处，那一刻你有什么感受？";
      }
      return "选一个你还记得的片段。回想那一刻，最明显的感受是什么？说不清也没关系。";
    }
    if (localStep === 1) {
      localStep = 2;
      return "在这个感受背后，你最希望得到什么？也许是有人听你说完，也许是留一点独处的时间。";
    }
    if (localStep === 2) {
      localStep = 3;
      return "今天能为自己做的一小步是什么？可以把它写成「等一会儿，我想先……」。";
    }
    localStep = 0;
    return "这轮练习可以停在这里。想留下刚才那一步，可以把它写进接力卡。也可以再说一件事，开始新一轮。";
  }

  function updateStage() {
    var state = activeSpeech && activeSpeech.started ? "speaking" : (pending ? "thinking" : "idle");
    stage.dataset.state = state;
    activity.hidden = state === "idle";
    activity.textContent = state === "speaking" ? "正在朗读" : (state === "thinking" ? "正在回复" : "");
  }

  function stopReading() {
    if (!activeSpeech) return;
    activeSpeech = null;
    speech.cancel();
    updateStage();
  }

  function localChineseVoice() {
    return speech && speech.getVoices().find(function (voice) {
      return voice.localService && /^zh(?:[-_]|$)/i.test(voice.lang);
    });
  }

  function readReply(text, preview) {
    if (!preview && voiceToggle.getAttribute("aria-pressed") !== "true") return;
    var voice = localChineseVoice();
    if (!voice) {
      if (preview) status.textContent = "浏览器暂未检测到本机中文语音，可继续阅读文字回复。";
      return;
    }
    stopReading();
    var utterance = new SpeechSynthesisUtterance(text);
    var reading = { started: false };
    activeSpeech = reading;
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = .96;
    utterance.onstart = function () {
      if (activeSpeech !== reading) return;
      reading.started = true;
      updateStage();
    };
    utterance.onboundary = function () {
      if (activeSpeech === reading) stage.dispatchEvent(new Event("speech-boundary"));
    };
    function finishReading() {
      if (activeSpeech !== reading) return;
      activeSpeech = null;
      updateStage();
    }
    utterance.onend = utterance.onerror = finishReading;
    try { speech.speak(utterance); } catch (_) { finishReading(); }
  }

  if (speech && typeof window.SpeechSynthesisUtterance === "function") {
    voiceToggle.hidden = false;
    voicePreview.hidden = false;
    voicePreview.addEventListener("click", function () {
      if (pending) return;
      readReply("你好，可以先从此刻在意的一件事说起。", true);
    });
    voiceToggle.addEventListener("click", function () {
      var enabled = voiceToggle.getAttribute("aria-pressed") === "true";
      if (!enabled && !localChineseVoice()) {
        status.textContent = "浏览器暂未检测到本机中文语音，可继续阅读文字回复。";
        return;
      }
      voiceToggle.setAttribute("aria-pressed", String(!enabled));
      voiceToggle.textContent = enabled ? "开启朗读" : "关闭朗读";
      if (enabled) stopReading();
    });
  }
  new MutationObserver(function () {
    if (!stage.closest(".view").classList.contains("active")) stopReading();
  }).observe(stage.closest(".view"), { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("pagehide", stopReading);

  function addMessage(role, text, urgent) {
    if (welcomeAnimation) { welcomeAnimation.cancel(); welcomeAnimation = null; }
    welcome.hidden = true;
    clearButton.hidden = false;
    list.hidden = false;
    var row = document.createElement("div");
    row.className = "chat-message " + role;
    if (urgent) row.classList.add("immediate");
    var bubble = document.createElement("div");
    bubble.className = "chat-bubble";
    var name = document.createElement("span");
    name.className = "chat-author";
    name.textContent = role === "assistant" ? (passcode ? "初贵" : "本地引导") : "我";
    var body = document.createElement("p");
    body.textContent = text;
    bubble.append(name, body);
    row.appendChild(bubble);
    list.appendChild(row);
    list.scrollTop = list.scrollHeight;
    if (role === "assistant" && !urgent) gesture("reply");
  }

  function addRetry(text) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "chat-retry";
    button.textContent = "重试上一条消息";
    button.addEventListener("click", function () {
      button.remove();
      send(text, false);
    });
    status.appendChild(document.createTextNode(" "));
    status.appendChild(button);
  }

  function setPending(value) {
    pending = value;
    sendButton.disabled = value;
    input.disabled = value;
    voicePreview.disabled = value;
    if (value) status.textContent = "初贵正在回复…";
    updateStage();
  }

  async function send(text, displayUser) {
    if (pending) return;
    stopReading();
    gesture("send");
    if (displayUser) { addMessage("user", text); input.value = ""; }
    status.textContent = "";
    // Local turns stay in the visible log only, never in the outbound history.
    if (!passcode) {
      var prompt = localPrompt(text);
      addMessage("assistant", prompt, riskPattern.test(text));
      readReply(prompt);
      input.focus({ preventScroll: true });
      return;
    }
    // Keep complete turns within the Worker's 12-message and 12,000-character limits.
    var history = messages.slice(-10);
    history.push({ role: "user", content: text });
    while (history.length > 1 && history.reduce(function (n, m) { return n + m.content.length; }, 0) > 12000) {
      history.splice(0, 2);
    }
    setPending(true);
    controller = new AbortController();
    var activeController = controller;
    var current = ++requestId;
    var timer = setTimeout(function () { activeController.abort(); }, 30000);
    try {
      var response = await fetch(new URL("chat", endpoint + "/").href, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + passcode },
        body: JSON.stringify({ messages: history }),
        cache: "no-store",
        credentials: "omit",
        signal: activeController.signal
      });
      if (current !== requestId) return;
      var data = await response.json();
      if (current !== requestId) return;
      if (!response.ok) throw new Error(data.error || "服务暂时不可用，请稍后重试。");
      if (!data.reply || typeof data.reply !== "string") throw new Error("回复格式异常，请重试。");
      messages = history.concat({ role: "assistant", content: data.reply.slice(0, 2000) });
      addMessage("assistant", data.reply, riskPattern.test(text));
      status.textContent = "";
      if (stage.closest(".view").classList.contains("active")) readReply(data.reply);
    } catch (error) {
      if (current !== requestId) return;
      status.textContent = error.name === "AbortError" ? "请求超时，请检查网络后重试。" : (error.message === "Failed to fetch" ? "连接失败，请检查后端地址与网络。" : error.message);
      addRetry(text);
    } finally {
      clearTimeout(timer);
      if (current === requestId) { setPending(false); controller = null; input.focus({ preventScroll: true }); }
    }
  }

  document.getElementById("chat-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var text = input.value.trim();
    if (!text || pending) return;
    if (text.length > 2000) { status.textContent = "每条消息最多 2000 字。"; return; }
    send(text, true);
  });
  input.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      document.getElementById("chat-form").requestSubmit();
    }
  });
  function selectTopic(button) {
    welcome.dataset.activeTopic = button ? button.dataset.topic : "";
    topicButtons.forEach(function (topic) {
      topic.setAttribute("aria-pressed", String(topic === button));
    });
  }

  topicButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      selectTopic(button);
      input.value = button.dataset.chatPrompt;
      gesture("input");
      input.focus({ preventScroll: true });
    });
  });
  input.addEventListener("input", function () {
    if (!input.value) selectTopic(null);
    gesture(input.value ? "input" : "reset");
  });
  settingsButton.addEventListener("click", function () {
    addressField.value = endpoint;
    settingsError.textContent = "";
    settings.showModal();
    settingsButton.setAttribute("aria-expanded", "true");
    (endpoint ? codeField : addressField).focus();
  });
  document.getElementById("settings-close").addEventListener("click", function () { settings.close(); });
  settings.addEventListener("close", function () {
    codeField.value = "";
    settingsButton.setAttribute("aria-expanded", "false");
  });

  function switchMode(code) {
    settings.close();
    clearConversation();
    passcode = code;
    updateMode();
  }
  if (localButton) localButton.addEventListener("click", function () { switchMode(""); });

  document.getElementById("chat-settings-save").addEventListener("click", function (event) {
    event.preventDefault();
    var raw = addressField.value.trim();
    var url;
    try { url = new URL(raw); } catch (error) { settingsError.textContent = "请输入有效的后端地址。"; return; }
    if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
      settingsError.textContent = "后端地址须使用 HTTPS。";
      return;
    }
    var code = codeField.value.trim();
    if (!code) { settingsError.textContent = "请输入访问口令。"; return; }
    endpoint = url.origin;
    try { localStorage.setItem("aichugui_worker_url", endpoint); } catch (error) { /* Storage may be disabled. */ }
    switchMode(code);
  });
  clearButton.addEventListener("click", clearConversation);
  function clearConversation() {
    stopReading();
    gesture("reset");
    requestId++;
    if (controller) controller.abort();
    controller = null;
    messages = [];
    localStep = 0;
    list.replaceChildren();
    list.hidden = true;
    welcome.hidden = false;
    clearButton.hidden = true;
    selectTopic(null);
    if (welcomeAnimation) { welcomeAnimation.cancel(); welcomeAnimation = null; }
    if (!reducedMotion.matches && welcome.animate) {
      var animation = welcome.animate([
        { opacity: 0.4, transform: "translateY(10px)" },
        { opacity: 1, transform: "translateY(0)" }
      ], { duration: 340, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
      welcomeAnimation = animation;
      animation.onfinish = function () { if (welcomeAnimation === animation) welcomeAnimation = null; };
    }
    setPending(false);
    status.textContent = "";
    input.value = "";
    input.focus({ preventScroll: true });
  }
}());
