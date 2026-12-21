(function () {
  "use strict";
  var titles = {
    chat: "AI 对话",
    home: "功能入口",
    ritual: "今日整理",
    listen: "倾听与梳理",
    practice: "沟通练习室",
    review: "关系复盘",
    handoff: "接力卡",
    toolbox: "成长工具箱",
    resources: "资源导航"
  };
  var riskWords = ["想死", "自杀", "自伤", "伤害自己", "不想活", "被打", "家暴", "暴力", "威胁", "强迫", "跟踪", "控制我"];
  var toolCopy = {
    boundary: ["边界表达卡", "我注意到[具体行为]，这让我感到[感受]。我希望[具体边界/请求]。如果暂时做不到，我会先[保护自己的行动]。", "边界不是控制对方，而是说明我能接受什么、会采取什么行动。"],
    pause: ["冲突暂停卡", "我现在有点激动，想暂停一下。我们可以在[具体时间]再继续谈这件事吗？暂停期间我会先[让自己稳定下来的事]。", "暂停要尽量约定回到对话的时间；如果存在即时安全风险，先离开危险环境并寻求现实帮助。"],
    stress: ["压力整理卡", "现在最占用我精力的事是[事情]。我能控制的部分是[一件小事]；我暂时需要的支持是[具体支持]。", "先区分可控事项和暂时不可控事项。压力持续影响日常时，可考虑联系可信任的人或学校支持资源。"],
    talk: ["谈话准备清单", "这次谈话的目标：[目标]。我最想说的两点：[要点]。我的边界是：[边界]。如果谈话不顺利，我可以：[支持/退出方式]。", "先写目标和边界，再选择安全、合适的时间与方式。你可以选择不谈、延期或邀请支持者。"],
    needs: ["关系需求清单", "我很重视：[重视的事]。我可以协商：[可调整的部分]。我目前不确定：[待想清楚的部分]。我希望被怎样对待：[具体行为]。", "需求不是对对方的命令。把抽象期待改写成可观察、可讨论的行为，有助于确认彼此是否合适。"],
    journal: ["情绪日记", "事件：[发生了什么]。感受：[情绪/身体反应]。我在意：[需要]。现在能照顾自己的小行动：[行动]。", "本次页面不保存记录。若记录内容涉及身份或隐私，请先删去可识别信息。"]
  };
  var ritual = { mood: "", mode: "" };
  var modeLabels = { listen: "倾听与梳理", practice: "沟通练习", review: "关系复盘" };
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var viewAnimation = null;
  var ritualAnimation = null;

  function byId(id) { return document.getElementById(id); }
  function revealResult(node) {
    node.tabIndex = -1;
    node.focus({ preventScroll: true });
    var rect = node.getBoundingClientRect();
    if (rect.top < 80 || rect.bottom > window.innerHeight - 80) {
      node.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
    }
  }
  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }
  function notify(message) {
    var node = byId("toast");
    node.textContent = message;
    node.classList.add("show");
    window.setTimeout(function () { node.classList.remove("show"); }, 2200);
  }
  function containsRisk(text) {
    return riskWords.some(function (word) { return text.indexOf(word) !== -1; });
  }
  function openView(name) {
    if (!titles[name]) return;
    var nextView = byId("view-" + name);
    if (nextView.classList.contains("active")) return;
    if (viewAnimation) { viewAnimation.cancel(); viewAnimation = null; }
    document.querySelectorAll(".view").forEach(function (view) { view.classList.remove("active"); });
    document.querySelectorAll(".nav-item").forEach(function (item) {
      var selected = item.dataset.view === name;
      item.classList.toggle("active", selected);
      if (selected) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    nextView.classList.add("active");
    byId("crumb").textContent = titles[name];
    window.scrollTo({ top: 0, behavior: "auto" });
    if (!reducedMotion.matches && nextView.animate) {
      var animation = nextView.animate([
        { opacity: 0.45, transform: "translateY(10px)" },
        { opacity: 1, transform: "translateY(0)" }
      ], { duration: 290, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
      viewAnimation = animation;
      animation.onfinish = function () { if (viewAnimation === animation) viewAnimation = null; };
    }
  }
  function safetyNotice() {
    return '<div class="safety-box"><b>先确认现实安全</b>你提到的内容可能涉及即时伤害风险。本演示不会尝试用聊天解决危机。请优先到安全地点，联系你信任的人或当地紧急服务；在中国大陆，紧急危险可拨打 110 / 120。你也可以联系学校官方心理支持渠道。</div>';
  }
  document.querySelectorAll("[data-view]").forEach(function (item) {
    item.addEventListener("click", function () { openView(item.dataset.view); });
  });
  document.querySelectorAll("[data-open]").forEach(function (item) {
    item.addEventListener("click", function () { openView(item.dataset.open); });
  });
  document.querySelectorAll("[data-fill]").forEach(function (button) {
    button.addEventListener("click", function () {
      byId("listen-input").value = button.dataset.fill;
      byId("listen-input").focus();
    });
  });

  byId("companion-toggle").addEventListener("click", function () {
    var card = byId("companion-card");
    var hidden = card.classList.toggle("portrait-hidden");
    byId("view-ritual").querySelector(".ritual-guide img").hidden = hidden;
    this.textContent = hidden ? "显示形象" : "隐藏形象";
  });
  function showRitualStep(step) {
    if (ritualAnimation) { ritualAnimation.cancel(); ritualAnimation = null; }
    [1, 2, 3].forEach(function (n) { byId("ritual-step-" + n).hidden = n !== step; });
    document.querySelectorAll(".ritual-progress i").forEach(function (node, index) {
      node.classList.toggle("current", index < step);
    });
    byId("ritual-guide-text").textContent = [
      "先选一个最接近此刻的感受。没有正确答案。",
      "接下来选一件最想先做的事。你随时可以改变选择。",
      "这只是一个起点。你可以停下、换窗口或直接结束。"
    ][step - 1];
    var currentStep = byId("ritual-step-" + step);
    revealResult(currentStep);
    if (!reducedMotion.matches && currentStep.animate) {
      var animation = currentStep.animate([
        { opacity: 0.35, transform: "translateX(12px)" },
        { opacity: 1, transform: "translateX(0)" }
      ], { duration: 320, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
      ritualAnimation = animation;
      animation.onfinish = function () { if (ritualAnimation === animation) ritualAnimation = null; };
    }
  }
  document.querySelectorAll("[data-mood]").forEach(function (button) {
    button.addEventListener("click", function () {
      ritual.mood = button.dataset.mood;
      document.querySelectorAll("[data-mood]").forEach(function (item) {
        var chosen = item === button;
        item.classList.toggle("selected", chosen);
        item.setAttribute("aria-pressed", String(chosen));
      });
    });
  });
  document.querySelectorAll("[data-mode]").forEach(function (button) {
    button.addEventListener("click", function () {
      ritual.mode = button.dataset.mode;
      document.querySelectorAll("[data-mode]").forEach(function (item) {
        var chosen = item === button;
        item.classList.toggle("selected", chosen);
        item.setAttribute("aria-pressed", String(chosen));
      });
    });
  });
  byId("ritual-next-1").addEventListener("click", function () {
    if (!ritual.mood) { notify("选一个最接近的感受，或直接跳过。"); return; }
    showRitualStep(2);
  });
  byId("ritual-next-2").addEventListener("click", function () {
    if (!ritual.mode) { notify("先选择今天想做的事。"); return; }
    byId("ritual-summary-mood").textContent = ritual.mood;
    byId("ritual-summary-mode").textContent = modeLabels[ritual.mode];
    byId("ritual-summary").textContent = "这只是一个起点。过程中可以停下或换一个窗口。";
    byId("handoff-mood").value = ritual.mood;
    byId("handoff-mode").value = ritual.mode;
    showRitualStep(3);
  });
  byId("ritual-enter").addEventListener("click", function () { openView(ritual.mode || "listen"); });
  byId("ritual-skip").addEventListener("click", function () { openView("listen"); });

  byId("handoff-create").addEventListener("click", function () {
    var card = {
      v: 1,
      mood: byId("handoff-mood").value,
      mode: byId("handoff-mode").value,
      next: byId("handoff-next").value.trim().replace(/\s+/g, " ").slice(0, 80)
    };
    byId("handoff-code").value = "爱初贵接力卡·1\n" + JSON.stringify(card);
    byId("handoff-card-mood").textContent = card.mood;
    byId("handoff-card-mode").textContent = modeLabels[card.mode];
    byId("handoff-card-next").textContent = card.next;
    byId("handoff-card-action").hidden = !card.next;
    var output = byId("handoff-output");
    output.hidden = false;
    byId("handoff-card-title").focus({ preventScroll: true });
    output.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "nearest" });
  });

  function selectHandoffText() {
    byId("handoff-plain-text").open = true;
    byId("handoff-code").focus();
    byId("handoff-code").select();
    notify("已选中文本，请手动复制。");
  }

  byId("handoff-copy").addEventListener("click", function () {
    var value = byId("handoff-code").value;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(function () { notify("接力卡已复制。"); }).catch(selectHandoffText);
    } else {
      selectHandoffText();
    }
  });
  byId("handoff-restore").addEventListener("click", function () {
    var raw = byId("handoff-import").value.trim().replace(/\r\n/g, "\n");
    var preview = byId("handoff-preview");
    preview.replaceChildren();
    if (!raw.startsWith("爱初贵接力卡·1\n")) { notify("接力卡格式不正确。"); return; }
    try {
      var card = JSON.parse(raw.slice("爱初贵接力卡·1\n".length));
      if (card.v !== 1 || !modeLabels[card.mode] || typeof card.mood !== "string" || typeof card.next !== "string") throw new Error("invalid");
      byId("handoff-mood").value = ["说不清", "有点乱", "委屈", "平静", "比刚才稳定一些"].indexOf(card.mood) !== -1 ? card.mood : "说不清";
      byId("handoff-mode").value = card.mode;
      byId("handoff-next").value = card.next.slice(0, 80);
      preview.innerHTML = '<div class="result-block"><b>已读取接力卡</b><span>感受：' + escapeHtml(card.mood) + '<br>下次先做：' + modeLabels[card.mode] + '<br>一小步：' + escapeHtml(card.next || "暂时留空") + '</span></div><button type="button" class="button button-primary" id="handoff-continue">继续整理 <span>→</span></button>';
      byId("handoff-continue").addEventListener("click", function () { openView(card.mode); });
      revealResult(preview);
    } catch (error) { notify("接力卡格式不正确。"); }
  });

  byId("reflect-btn").addEventListener("click", function () {
    var text = byId("listen-input").value.trim();
    var output = byId("listen-result");
    if (!text) { notify("先写下你愿意分享的一句话。"); byId("listen-input").focus(); return; }
    if (containsRisk(text)) {
      output.innerHTML = '<div class="result-content">' + safetyNotice() + '<p>如果你愿意，可以先告诉身边可信任的人：“我现在需要你陪我去一个安全的地方。”</p></div>';
      revealResult(output);
      return;
    }
    output.innerHTML = '<div class="result-content"><h3>先把想法分成四部分</h3>' +
      '<div class="result-block"><b>你描述的事情</b><span>' + escapeHtml(text) + '</span></div>' +
      '<div class="result-block"><b>可能的感受</b><span>试着从紧张、失落、委屈、困惑、安心或生气中选一个，也可以换成你自己的词。</span></div>' +
      '<div class="result-block"><b>你可能在意的需要</b><span>例如尊重、清晰、陪伴、空间或被认真倾听。由你来判断哪些符合。</span></div>' +
      '<div class="result-block"><b>一个可选的小步骤</b><span>先暂停几分钟，或写下想问对方的一句话。你不必现在就做决定。</span></div>' +
      '<p class="panel-foot">这份整理由本地规则生成，仅供自我回顾。</p></div>';
    revealResult(output);
  });

  function draftSentence(text) {
    if (/[。！？…!?.][”’"'」』）)]*$/.test(text)) return text;
    var phrase = text.replace(/[，,、；;：:]+$/, "");
    return phrase + (/[吗呢]$/.test(phrase) ? "？" : "。");
  }

  byId("draft-btn").addEventListener("click", function () {
    var eventText = byId("practice-event").value.trim();
    var need = byId("practice-need").value.trim();
    var goal = byId("goal-select").value;
    var out = byId("draft-result");
    if (!eventText) { notify("先补充一条具体情境。"); byId("practice-event").focus(); return; }
    if (containsRisk(eventText + " " + need)) {
      out.innerHTML = '<div class="result-content">' + safetyNotice() + '<p>请先确保安全，等安全后再考虑是否沟通。</p></div>';
      revealResult(out);
      return;
    }
    var ask = need ? draftSentence(need) : "我们可以找个合适的时间聊聊吗？";
    out.innerHTML = '<div class="result-content"><h3>你的沟通练习草稿</h3>' +
      '<div class="result-block"><b>表达目标</b><span>' + escapeHtml(goal) + '</span></div>' +
      '<div class="result-block"><label class="field-label" for="practice-draft">可以这样开始</label><textarea id="practice-draft" rows="4"></textarea></div>' +
      '<div class="result-block"><b>发送前检查</b><span>这段话是否符合你的真实感受？请求是否具体？你是否愿意在这个时间和场合沟通？</span></div>' +
      '<p class="panel-foot">这只是可编辑草稿，不会替你发送，也不保证对方的反应。</p></div>';
    byId("practice-draft").value = draftSentence(eventText) + ask;
    revealResult(out);
  });

  byId("review-btn").addEventListener("click", function () {
    var fields = [
      ["发生的事实", byId("review-event").value],
      ["我的感受", byId("review-feeling").value],
      ["我在意的需要", byId("review-need").value],
      ["一个可选的小行动", byId("review-next").value]
    ];
    if (!fields.some(function (entry) { return entry[1].trim(); })) { notify("至少填写一项，再开始复盘。"); return; }
    if (containsRisk(fields.map(function (entry) { return entry[1]; }).join(" "))) {
      byId("review-result").innerHTML = '<div class="review-card">' + safetyNotice() + '</div>';
      revealResult(byId("review-result"));
      return;
    }
    var content = fields.map(function (entry) {
      return "<p><strong>" + entry[0] + "：</strong>" + (entry[1].trim() ? escapeHtml(entry[1]) : "暂时留空") + "</p>";
    }).join("");
    byId("review-result").innerHTML = '<div class="review-card"><h3>我的关系复盘</h3>' + content + '<p>这份记录只用于整理你的想法，不足以判断任何人的全部动机。</p></div>';
    revealResult(byId("review-result"));
  });

  // Drafts live in the current tab only, just like the other exercises.
  var toolDrafts = Object.create(null);
  var tools = document.querySelectorAll("[data-tool]");
  tools.forEach(function (button) {
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-controls", "tool-detail");
    button.addEventListener("click", function () {
      var copy = toolCopy[button.dataset.tool];
      var detail = byId("tool-detail");
      tools.forEach(function (tool) {
        tool.setAttribute("aria-pressed", String(tool === button));
      });
      detail.innerHTML = "<h2>" + escapeHtml(copy[0]) + "</h2><p>" + escapeHtml(copy[2]) + "</p>" +
        '<textarea rows="3" aria-label="' + escapeHtml(copy[0]) + '填写区" placeholder="' + escapeHtml(copy[1]) + '"></textarea>' +
        '<button class="button button-primary tool-copy">复制到剪贴板</button>';
      var field = detail.querySelector("textarea");
      field.value = toolDrafts[button.dataset.tool] || "";
      field.addEventListener("input", function () { toolDrafts[button.dataset.tool] = field.value; });
      revealResult(detail);
      detail.querySelector(".tool-copy").addEventListener("click", function () {
        var text = detail.querySelector("textarea").value.trim();
        if (!text) { notify("先在卡片中整理你的内容。"); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { notify("已复制到剪贴板。"); }).catch(function () { notify("复制失败，请手动选择文本。"); });
        } else { notify("请手动选择并复制文本。"); }
      });
    });
  });
}());
