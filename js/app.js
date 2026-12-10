/* AWL web - 页面与交互：完整复刻小程序 6 个页面 */
(function () {
  "use strict";

  var view = document.getElementById("view");
  var tabbar = document.getElementById("tabbar");
  var topbar = document.getElementById("topbar");
  var topbarTitle = document.getElementById("topbar-title");
  var modalRoot = document.getElementById("modal-root");

  var APP = {
    session: null,
    sessionKey: "",
    wordbook: { query: "", filter: "all", unitIndex: 0, limit: 60, modal: null },
    review: { subtab: "wrong", modal: null },
    checkin: { theme: "green" }
  };

  var GOALS = [10, 15, 20, 30, 50];
  var MODE_LABELS = {
    choice: "看拼写 · 中文四选一",
    context: "读例句 · 语境选词义",
    spell: "看释义/例句 · 拼写默写",
    flashcard: "墨墨闪卡 · 三态自测"
  };
  var THEME_COLORS = {
    green: ["#10b981", "#0f766e"],
    navy: ["#2563eb", "#1e293b"],
    amber: ["#f59e0b", "#c2410c"]
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function tokenHtml(tokens, targetClass) {
    return tokens.map(function (t) {
      return '<span class="' + (t.isTarget ? (targetClass || "hl-word") : "") + '">' + esc(t.text) + "</span>";
    }).join("");
  }

  function parseHash() {
    var raw = (location.hash || "#home").slice(1);
    var parts = raw.split("?");
    var params = {};
    if (parts[1]) new URLSearchParams(parts[1]).forEach(function (v, k) { params[k] = v; });
    return { path: parts[0] || "home", params: params };
  }

  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  /* ---------------- 首页 ---------------- */
  function scopeOptions() {
    var opts = [{ value: "smart", label: "今日智能计划（新词+复习）" },
      { value: "wrong", label: "错题本专项强化" },
      { value: "starred", label: "收藏夹重点词" }];
    for (var u = 1; u <= Study.TOTAL_UNITS; u++) {
      var start = (u - 1) * 20;
      var end = Math.min(u * 20, Study.WORDS.length);
      opts.push({ value: "unit:" + u,
        label: "Unit " + u + " (" + Study.WORDS[start].w + " - " + Study.WORDS[end - 1].w + ")" });
    }
    return opts;
  }

  function renderHome() {
    var state = Study.getState();
    var stats = Study.getSummaryStats();
    var pool = Study.getScopeWords();
    var dueCount = Study.getDueWords(pool).length;
    var todayPct = Math.min(100, Math.round((stats.todayDone / stats.dailyGoal) * 100));
    var masteryPct = Math.round((stats.mastered / stats.totalWords) * 100);
    var opts = scopeOptions();
    var scopeIdx = Math.max(0, opts.findIndex(function (o) { return o.value === state.scope; }));
    var goalIdx = Math.max(0, GOALS.indexOf(state.dailyGoal));

    view.innerHTML =
      '<div class="top-strip">' +
        '<div class="brand-row">' +
          '<div class="brand-badge">AWL</div>' +
          '<div><div class="brand-title">570 学术核心母词</div>' +
          '<div class="muted">29 个单元 · PDF 粗体词全覆盖</div></div>' +
        '</div>' +
        '<div class="accent-pill" data-act="toggle-accent">' +
          (state.accent === "en-US" ? "美音 US" : "英音 UK") + '</div>' +
      '</div>' +
      '<div class="hero-card">' +
        '<div class="hero-top"><div>' +
          '<div class="hero-tag">' + esc(Study.getScopeLabel()) + '</div>' +
          '<div class="hero-num"><span>' + stats.todayDone + '</span><span class="hero-goal"> / ' + stats.dailyGoal + ' 词</span></div>' +
          '<div class="hero-sub">待复习 ' + dueCount + ' 词 · 连续打卡 ' + stats.streak + ' 天</div>' +
        '</div><div class="pct-circle"><span class="pct-val">' + todayPct + '%</span><span class="pct-lbl">今日目标</span></div></div>' +
        '<div class="mastery-wrap"><div class="mastery-head"><span>总词库掌握进度</span><span>' + stats.mastered + ' / ' + stats.totalWords + '</span></div>' +
          '<div class="track"><div class="fill" style="width:' + masteryPct + '%"></div></div></div>' +
        '<div class="hero-actions">' +
          '<div class="cta-main" data-act="start" data-mode="smart"><span>开始今日背诵（多维混合记忆）</span><span>→</span></div>' +
          '<div class="cta-checkin" data-act="open-checkin">🎴 生成今日学习打卡分享卡片</div>' +
        '</div>' +
      '</div>' +
      '<div class="card settings-card">' +
        '<div class="picker-col"><span class="picker-lbl">背诵范围</span><div class="picker-val">' +
          '<select data-select="scope">' + opts.map(function (o, i) {
            return '<option value="' + esc(o.value) + '"' + (i === scopeIdx ? " selected" : "") + '>' + esc(o.label) + '</option>';
          }).join("") + '</select></div></div>' +
        '<div class="picker-divider"></div>' +
        '<div class="picker-col small-col"><span class="picker-lbl">每日词数</span><div class="picker-val">' +
          '<select data-select="goal">' + GOALS.map(function (g, i) {
            return '<option value="' + g + '"' + (i === goalIdx ? " selected" : "") + '>' + g + ' 词</option>';
          }).join("") + '</select></div></div>' +
      '</div>' +
      '<div class="section-title-row"><span class="section-title">专项记忆模式</span><span class="muted">扇贝 / 墨墨式多维巩固</span></div>' +
      '<div class="mode-grid">' +
        modeCard("choice", "A", "ico-green", "拼写 → 中文四选一", "看拼写与音标，快速辨析词义") +
        modeCard("context", "文", "ico-blue", "例句语境 → 选中文", "在学术句子中猜词义，附翻译") +
        modeCard("spell", "✎", "ico-amber", "释义/例句挖空拼写", "看中文与挖空例句，拼出单词") +
        modeCard("flashcard", "卡", "ico-purple", "墨墨闪卡自测", "认识/模糊/忘记 + 搭配词族") +
      '</div>' +
      '<div class="tip-banner"><span class="tip-bold">记忆建议：</span>' +
        '每个单词均附带 PDF 重点强调的「学术搭配」与「同族衍生词」，搭配复习效率更高。完成一组背诵后可生成打卡图发到班级群！</div>';
  }

  function modeCard(mode, ico, cls, name, desc) {
    return '<div class="mode-card" data-act="start" data-mode="' + mode + '">' +
      '<div class="mode-ico ' + cls + '">' + ico + '</div>' +
      '<div class="mode-name">' + name + '</div><div class="mode-desc">' + desc + '</div></div>';
  }

  /* ---------------- 学习会话 ---------------- */
  function initSession(mode, scope) {
    var queue = Study.buildSessionQueue(mode, scope || undefined);
    APP.session = {
      baseMode: mode, scopeOverride: scope || "", queue: queue, queueLength: queue.length,
      index: 0, currentItem: null, qMode: "choice", modeBadge: "", progressPct: 0,
      isStarred: false, answered: false, selectedIdx: -1, options: [], letters: ["A", "B", "C", "D"],
      sentenceTokens: [], blankTokens: [], wordLen: 0, spellInput: "", spellPlaceholder: "请输入英文拼写...",
      spellCorrect: false, hintLevel: 0, flashRated: false, correctCount: 0,
      wrongSet: new Set(), wrongList: [], accuracy: 100, finished: false, isEmpty: queue.length === 0
    };
    if (queue.length) loadQuestion(0);
  }

  function loadQuestion(idx) {
    var s = APP.session;
    if (!s) return;
    if (idx >= s.queue.length) {
      var wrongList = Array.from(s.wrongSet || []);
      s.finished = true;
      s.progressPct = 100;
      s.wrongList = wrongList;
      s.accuracy = s.queue.length ? Math.round((s.correctCount / s.queue.length) * 100) : 100;
      return;
    }
    var entry = s.queue[idx];
    var item = entry.item;
    var state = Study.getState();
    var options = (entry.qMode === "choice" || entry.qMode === "context") ? Study.pickDistractors(item) : [];
    s.index = idx;
    s.currentItem = item;
    s.qMode = entry.qMode;
    s.modeBadge = MODE_LABELS[entry.qMode] + (entry.retried ? "（错词回炉巩固）" : "");
    s.progressPct = Math.round((idx / s.queue.length) * 100);
    s.isStarred = state.starred.indexOf(item.w) >= 0;
    s.answered = false;
    s.selectedIdx = -1;
    s.options = options;
    s.sentenceTokens = Study.splitSentenceTokens(item.ex, item.w, false);
    s.blankTokens = Study.splitSentenceTokens(item.ex, item.w, true);
    s.wordLen = item.w.length;
    s.spellInput = "";
    s.spellPlaceholder = "请输入英文拼写...";
    s.spellCorrect = false;
    s.hintLevel = 0;
    s.flashRated = false;
    if (entry.qMode === "choice" || entry.qMode === "flashcard") AudioPlayer.playAudio(item.w);
  }

  function requeueCurrent() {
    var s = APP.session;
    var queue = s.queue.slice();
    var entry = queue[s.index];
    if (!entry || entry.retried) return;
    var alt = ["choice", "context", "spell"].filter(function (m) { return m !== entry.qMode; });
    var nextMode = alt[Math.floor(Math.random() * alt.length)];
    var insertAt = Math.min(queue.length, s.index + 3);
    queue.splice(insertAt, 0, { item: entry.item, qMode: nextMode, retried: true });
    s.queue = queue;
    s.queueLength = queue.length;
  }

  function chooseOption(idx) {
    var s = APP.session;
    if (!s || s.answered) return;
    var chosen = s.options[idx];
    var item = s.currentItem;
    if (chosen && chosen.correct) {
      Study.recordAnswer(item.w, "good");
      s.correctCount++;
    } else {
      Study.recordAnswer(item.w, "bad");
      s.wrongSet.add(item.w);
      requeueCurrent();
    }
    s.answered = true;
    s.selectedIdx = idx;
    render();
  }

  function checkSpell() {
    var s = APP.session;
    if (!s || s.answered) return;
    var val = (s.spellInput || "").trim();
    if (!val) return;
    var item = s.currentItem;
    var ok = Study.isSpellMatch(item.w, val);
    if (ok) {
      Study.recordAnswer(item.w, s.hintLevel > 0 ? "fuzzy" : "good");
      s.correctCount++;
    } else {
      Study.recordAnswer(item.w, "bad");
      s.wrongSet.add(item.w);
      requeueCurrent();
    }
    AudioPlayer.playAudio(item.w);
    s.answered = true;
    s.spellCorrect = ok;
    render();
  }

  function giveUpSpell() {
    var s = APP.session;
    if (!s || s.answered) return;
    var item = s.currentItem;
    Study.recordAnswer(item.w, "bad");
    s.wrongSet.add(item.w);
    requeueCurrent();
    AudioPlayer.playAudio(item.w);
    s.answered = true;
    s.spellCorrect = false;
    render();
  }

  function rateFlashcard(rate) {
    var s = APP.session;
    if (!s || !s.currentItem) return;
    var item = s.currentItem;
    Study.recordAnswer(item.w, rate);
    if (rate === "good") s.correctCount++;
    else {
      if (rate === "bad") s.wrongSet.add(item.w);
      requeueCurrent();
    }
    s.answered = true;
    s.flashRated = true;
    render();
  }

  function renderSession() {
    var s = APP.session;
    if (!s) { view.innerHTML = ""; return; }

    if (s.isEmpty) {
      view.innerHTML = '<div class="card empty-box"><div class="empty-ico">📭</div>' +
        '<div class="empty-title">当前学习范围暂无单词</div><div class="muted">请返回首页切换其他单元或背诵范围</div>' +
        '<div class="primary-btn" data-act="go-home" style="margin-top:16px">返回首页</div></div>';
      return;
    }

    if (s.finished) {
      view.innerHTML = '<div class="card summary-box">' +
        '<div class="summary-emoji">🎉</div><div class="summary-title">本组背诵完成！</div>' +
        '<div class="muted">共完成 ' + s.queueLength + ' 题 · 正确率 ' + s.accuracy + '%</div>' +
        (s.wrongList.length > 0
          ? '<div class="wrong-tip"><span>以下 ' + s.wrongList.length + ' 个薄弱词已自动收入「错题本」：</span>' +
            '<span class="wrong-words">' + esc(s.wrongList.join(", ")) + '</span></div>'
          : '<div class="good-tip">太棒了，本组全部一次掌握！</div>') +
        '<div class="primary-btn" data-act="session-checkin">🎴 生成本次打卡分享卡片</div>' +
        '<button class="share-btn" data-act="share">分享给微信好友 / 班级群</button>' +
        '<div class="outline-btn" data-act="restart">再学一组</div>' +
        '<div class="outline-btn" data-act="go-home">返回学习主页</div></div>';
      return;
    }

    var item = s.currentItem;
    var html = '<div class="sess-top">' +
      '<div class="prog-track"><div class="prog-fill" style="width:' + s.progressPct + '%"></div></div>' +
      '<span class="prog-txt">' + (s.index + 1) + ' / ' + s.queueLength + '</span>' +
      '<span class="star-ico" data-act="toggle-star">' + (s.isStarred ? "★" : "☆") + '</span></div>' +
      '<div class="mode-pill">' + esc(s.modeBadge) + '</div><div class="card quiz-card">';

    if (s.qMode === "choice" || s.qMode === "flashcard") {
      html += '<div class="word-head"><div class="word-title">' + esc(item.w) + '</div>' +
        '<div class="ipa-row"><span class="muted">' + esc(item.ipa) + '</span>' +
        '<span class="pos-tag">' + esc(item.pos) + '</span>' +
        '<span class="speak-pill" data-act="speak-word">🔊 发音</span></div></div>';
      if (s.qMode === "flashcard" && !s.answered) {
        html += '<div class="tap-reveal" data-act="reveal">点击查看中文释义、搭配与双语例句</div>' +
          flashRateButtons("rate", "下一词", "继续巩固", "稍后回炉", "flash-btns");
      }
    } else if (s.qMode === "context") {
      html += '<div class="ctx-head"><span class="pos-tag">' + esc(item.pos) + ' · ' + esc(item.ipa) + '</span>' +
        '<span class="speak-pill" data-act="speak-sentence">🔊 朗读例句</span></div>' +
        '<div class="context-box">' + tokenHtml(s.sentenceTokens) + '</div>';
    } else if (s.qMode === "spell") {
      html += '<div class="ctx-head"><span class="pos-tag">' + esc(item.pos) + ' · ' + s.wordLen + ' 个字母</span>' +
        '<span class="speak-pill" data-act="speak-word">🔊 听发音</span></div>' +
        '<div class="spell-zh">' + esc(item.zh) + '</div>' +
        '<div class="context-box">' + tokenHtml(s.blankTokens, "blank-slot") + '</div>' +
        '<div class="spell-row"><input id="spellInput" class="spell-input ' +
          (s.answered ? (s.spellCorrect ? "ok" : "err") : "") + '" value="' + esc(s.spellInput) +
          '" placeholder="' + esc(s.spellPlaceholder) + '"' + (s.answered ? " disabled" : "") + ' />' +
          '<button class="spell-ok-btn" data-act="check-spell">确认</button></div>';
      if (!s.answered) {
        html += '<div class="spell-helpers"><button class="helper-btn" data-act="hint">💡 提示首字母</button>' +
          '<button class="helper-btn" data-act="give-up">不会，查看答案</button></div>';
      }
    }

    if (s.qMode === "choice" || s.qMode === "context") {
      html += '<div class="options-list">' + s.options.map(function (o, i) {
        var cls = s.answered ? (o.correct ? "opt-ok" : (s.selectedIdx === i ? "opt-err" : "")) : "";
        return '<button class="option-btn ' + cls + '" data-act="choose" data-idx="' + i + '">' +
          '<span class="opt-letter">' + s.letters[i] + '</span><span class="opt-zh">' + esc(o.zh) + '</span></button>';
      }).join("") + '</div>';
    }

    if (s.answered) {
      html += '<div class="reveal-panel">';
      if (s.qMode === "context" || s.qMode === "spell") {
        html += '<div class="ans-word-banner"><span class="ans-word">' + esc(item.w) + '</span>' +
          '<span class="muted"> ' + esc(item.ipa) + '</span></div>';
      }
      html += '<div class="reveal-zh"><span class="pos-tag">' + esc(item.pos) + '</span> ' + esc(item.zh) + '</div>' +
        '<div class="reveal-ex"><div class="ex-en">' + tokenHtml(s.sentenceTokens) + '</div>' +
        '<div class="ex-zh">' + esc(item.exZh) + '</div>' +
        '<span class="speak-pill" data-act="speak-sentence" style="margin-top:6px">🔊 朗读例句</span></div>' +
        '<div class="meta-block"><div><span class="meta-k">常用学术搭配：</span>' + esc(item.colloc) + '</div>' +
        '<div><span class="meta-k">PDF 同族衍生词：</span>' + esc(item.fam === "-" ? "无变形（独立词）" : item.fam) + '</div></div>';
      if (s.qMode === "flashcard" && !s.flashRated) {
        html += flashRateButtons("submit-flash", "下一词", "下一词", "回炉重测", "flash-btns");
      } else {
        html += '<button class="primary-btn" data-act="next">下一个 →</button>';
      }
      html += '</div>';
    }
    html += '</div>';
    view.innerHTML = html;
  }

  function flashRateButtons(act, t1, t2, t3, cls) {
    return '<div class="' + cls + '">' +
      '<button class="rate-btn rate-know" data-act="' + act + '" data-rate="good"><span class="rate-t">认识</span><span class="rate-s">' + t1 + '</span></button>' +
      '<button class="rate-btn rate-fuzzy" data-act="' + act + '" data-rate="fuzzy"><span class="rate-t">模糊</span><span class="rate-s">' + t2 + '</span></button>' +
      '<button class="rate-btn rate-forget" data-act="' + act + '" data-rate="bad"><span class="rate-t">忘记</span><span class="rate-s">' + t3 + '</span></button>' +
      '</div>';
  }

  /* ---------------- 词库 ---------------- */
  function unitOptions() {
    var opts = [{ value: 0, label: "全部单元（Unit 1 - Unit " + Study.TOTAL_UNITS + "）" }];
    for (var u = 1; u <= Study.TOTAL_UNITS; u++) {
      var start = (u - 1) * 20;
      var end = Math.min(u * 20, Study.WORDS.length);
      opts.push({ value: u, label: "Unit " + u + " (" + Study.WORDS[start].w + " - " + Study.WORDS[end - 1].w + ") · " + (end - start) + "词" });
    }
    return opts;
  }

  function filteredWords() {
    var w = APP.wordbook;
    var q = (w.query || "").trim().toLowerCase();
    var unitVal = unitOptions()[w.unitIndex].value;
    return Study.WORDS.filter(function (item) {
      if (unitVal > 0 && item.unit !== unitVal) return false;
      var lv = Study.getWordLevel(item.w);
      if (w.filter === "new" && lv !== 0) return false;
      if (w.filter === "learning" && !(lv > 0 && lv < 4)) return false;
      if (w.filter === "mastered" && lv < 4) return false;
      if (q) {
        var hay = (item.w + " " + item.zh + " " + item.fam + " " + item.colloc).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function wordRowHtml(item) {
    var lv = Study.getWordLevel(item.w);
    var cls = lv >= 4 ? "st-mastered" : lv > 0 ? "st-learning" : "st-new";
    var txt = lv >= 4 ? "已掌握" : lv > 0 ? "学习中" : "未学";
    return '<div class="word-row" data-act="open-modal" data-word="' + esc(item.w) + '">' +
      '<div class="row-left"><div class="row-top"><span class="row-w">' + esc(item.w) + '</span>' +
      '<span class="muted">' + esc(item.ipa) + ' · Unit ' + item.unit + '</span></div>' +
      '<div class="row-zh">' + esc(item.pos + " " + item.zh) + '</div></div>' +
      '<span class="badge-state ' + cls + '">' + txt + '</span></div>';
  }

  function wordbookListHtml() {
    var w = APP.wordbook;
    var filtered = filteredWords();
    var slice = filtered.slice(0, w.limit);
    var html = slice.length ? slice.map(wordRowHtml).join("") : '<div class="empty-state">没有找到匹配的单词</div>';
    if (filtered.length > slice.length) {
      html += '<button class="outline-btn" data-act="load-more" style="margin-top:8px">加载更多（还有 ' +
        (filtered.length - slice.length) + ' 个词）</button>';
    }
    return html;
  }

  function renderWordbook() {
    var w = APP.wordbook;
    var chips = [["all", "全部 (570)"], ["new", "未学"], ["learning", "学习中"], ["mastered", "已掌握"]];
    view.innerHTML = '<div class="search-wrap"><input id="searchInput" class="search-input" data-input="query" ' +
        'placeholder="搜索英文单词、中文释义或同族词..." value="' + esc(w.query) + '" /></div>' +
      '<div class="filter-row">' + chips.map(function (c) {
        return '<button class="chip ' + (w.filter === c[0] ? "active" : "") + '" data-act="set-filter" data-f="' +
          c[0] + '">' + c[1] + '</button>';
      }).join("") + '</div>' +
      '<div class="unit-picker-box"><div class="unit-picker-val"><select data-select="unit">' +
        unitOptions().map(function (o, i) {
          return '<option value="' + i + '"' + (i === w.unitIndex ? " selected" : "") + '>' + esc(o.label) + '</option>';
        }).join("") + '</select></div></div>' +
      '<div id="word-list">' + wordbookListHtml() + '</div>';
  }

  /* ---------------- 错题本 / 收藏 ---------------- */
  function renderReview() {
    var r = APP.review;
    var state = Study.getState();
    var keys = r.subtab === "wrong" ? state.wrongBook : state.starred;
    var list = keys.map(function (w) { return Study.WORD_MAP.get(w); }).filter(Boolean);
    view.innerHTML = '<div class="seg-bar">' +
        '<div class="seg-item ' + (r.subtab === "wrong" ? "active" : "") + '" data-act="switch-subtab" data-tab="wrong">错题本 (' + state.wrongBook.length + ')</div>' +
        '<div class="seg-item ' + (r.subtab === "starred" ? "active" : "") + '" data-act="switch-subtab" data-tab="starred">生词收藏 (' + state.starred.length + ')</div></div>' +
      (list.length ? '<div class="quiz-cta" data-act="start-quiz">用当前列表开始专项混合练习 →</div>' : '') +
      (list.length ? "" : '<div class="empty-state">' +
        (r.subtab === "wrong" ? "太棒了！目前错题本为空 🎉" : "还没有收藏单词，背诵时点击右上角 ☆ 即可收藏") + '</div>') +
      list.map(wordRowHtml).join("");
  }

  /* ---------------- 统计 ---------------- */
  function renderStats() {
    var state = Study.getState();
    var stats = Study.getSummaryStats();
    var maxVal = 1;
    var rawDays = [];
    for (var i = 6; i >= 0; i--) {
      var k = Study.todayKey(-i);
      var val = state.history[k] || 0;
      if (val > maxVal) maxVal = val;
      rawDays.push({ label: k.slice(5), val: val });
    }
    var bars = rawDays.map(function (d) {
      return { label: d.label, val: d.val, h: Math.max(8, Math.round((d.val / maxVal) * 70)) };
    });
    view.innerHTML = '<div class="stats-grid">' +
        statBox(stats.learned, "已学词数") + statBox(stats.mastered, "已掌握") +
        statBox(stats.streak, "连续打卡(天)") + statBox(stats.accuracy + "%", "答题正确率") +
      '</div>' +
      '<button class="primary-btn" data-act="open-checkin" style="margin-bottom:12px">🎴 生成我的打卡分享海报</button>' +
      '<div class="card"><div class="card-title">最近 7 天答题数</div><div class="week-chart">' +
        bars.map(function (b) {
          return '<div class="bar-col"><span class="bar-val">' + b.val + '</span>' +
            '<div class="bar-fill" style="height:' + b.h + 'px"></div><span class="bar-day">' + b.label + '</span></div>';
        }).join("") + '</div></div>' +
      '<div class="card"><div class="card-title">进度备份与恢复</div>' +
        '<div class="muted" style="margin-bottom:9px">学习记录自动保存在本机浏览器中。你可以将进度复制为 JSON 文本保存，换设备后粘贴恢复。</div>' +
        '<div class="btn-row"><button class="outline-btn flex-1" data-act="export">复制进度备份</button>' +
        '<button class="outline-btn flex-1" data-act="import">从剪贴板恢复</button></div>' +
        '<div class="danger-link" data-act="reset">清空所有学习记录</div></div>';
  }

  function statBox(num, label) {
    return '<div class="stat-box"><span class="stat-num">' + esc(num) + '</span><span class="muted">' + label + '</span></div>';
  }

  /* ---------------- 打卡卡片 ---------------- */
  function renderCheckin() {
    var state = Study.getState();
    var stats = Study.getSummaryStats();
    var fw = Study.getFeaturedCheckinWord();
    var params = parseHash().params;
    var sessionCount = params.sessionCount ? parseInt(params.sessionCount, 10) : 0;
    var sessionAcc = params.sessionAcc !== undefined ? parseInt(params.sessionAcc, 10) : stats.accuracy;
    if (isNaN(sessionAcc)) sessionAcc = stats.accuracy;

    view.innerHTML = '<div class="poster-card theme-' + APP.checkin.theme + '">' +
        '<div class="poster-top"><div><div class="poster-tag">AWL 学术核心词汇打卡</div>' +
          '<div class="poster-date">' + Study.todayKey() + '</div></div>' +
          '<div class="streak-pill">🔥 连续 ' + stats.streak + ' 天</div></div>' +
        '<div class="poster-user"><span class="user-name">' + esc(state.studentName || "AWL 打卡学习者") + '</span>' +
          '<span class="user-badge">已完成今日学习</span></div>' +
        '<div class="poster-metrics">' +
          '<div class="metric-item"><span class="m-num">' + (sessionCount || stats.todayDone) + '</span><span class="m-lbl">今日答题</span></div>' +
          '<div class="metric-item"><span class="m-num">' + stats.mastered + '/570</span><span class="m-lbl">已掌握词数</span></div>' +
          '<div class="metric-item"><span class="m-num">' + sessionAcc + '%</span><span class="m-lbl">正确率</span></div>' +
        '</div>' +
        '<div class="poster-quote"><div class="q-label">今日精选学术词</div>' +
          '<div class="q-word">' + esc(fw.w) + ' <span class="q-ipa">' + esc(fw.ipa) + '</span></div>' +
          '<div class="q-zh">' + esc(fw.pos + " " + fw.zh) + '</div>' +
          '<div class="q-ex">' + esc(fw.ex) + '</div><div class="q-exzh">' + esc(fw.exZh) + '</div></div>' +
        '<div class="poster-foot">Academic Word List · 570 粗体母词全覆盖</div></div>' +
      '<div class="card"><div class="ctrl-label">打卡署名（可填姓名或班级）</div>' +
        '<input id="nameInput" class="name-input" maxlength="18" data-input="name" value="' + esc(state.studentName || "") + '" placeholder="例如：高二(3)班 张同学" />' +
        '<div class="ctrl-label" style="margin-top:10px">卡片配色风格</div><div class="theme-row">' +
        [["green", "翡翠绿"], ["navy", "深海蓝"], ["amber", "暖阳橙"]].map(function (t) {
          return '<div class="theme-dot dot-' + t[0] + ' ' + (APP.checkin.theme === t[0] ? "active" : "") +
            '" data-act="set-theme" data-t="' + t[0] + '">' + t[1] + '</div>';
        }).join("") + '</div></div>' +
      '<button class="primary-btn" data-act="save-poster">💾 保存打卡图片</button>' +
      '<button class="share-btn" data-act="share-checkin">📤 转发打卡到微信群 / 好友</button>';
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    var chars = Array.from(text || "");
    var line = "", lineCount = 0;
    for (var i = 0; i < chars.length; i++) {
      var testLine = line + chars[i];
      if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
        ctx.fillText(line, x, y + lineCount * lineHeight);
        line = chars[i];
        lineCount++;
        if (maxLines && lineCount >= maxLines) return y + lineCount * lineHeight;
      } else line = testLine;
    }
    if (line) { ctx.fillText(line, x, y + lineCount * lineHeight); lineCount++; }
    return y + lineCount * lineHeight;
  }

  function savePoster() {
    var state = Study.getState();
    var stats = Study.getSummaryStats();
    var fw = Study.getFeaturedCheckinWord();
    var params = parseHash().params;
    var sessionCount = params.sessionCount ? parseInt(params.sessionCount, 10) : stats.todayDone;
    var sessionAcc = params.sessionAcc !== undefined ? parseInt(params.sessionAcc, 10) : stats.accuracy;
    if (isNaN(sessionAcc)) sessionAcc = stats.accuracy;

    var canvas = document.getElementById("posterCanvas");
    var ctx = canvas.getContext("2d");
    var width = 680, height = 900;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(2, 2);
    var colors = THEME_COLORS[APP.checkin.theme] || THEME_COLORS.green;
    var c1 = colors[0], c2 = colors[1];
    var grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, c1); grad.addColorStop(1, c2);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.font = "bold 24px sans-serif";
    ctx.fillText("AWL 学术核心词汇打卡", 44, 68);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 42px sans-serif"; ctx.fillText(Study.todayKey(), 44, 122);
    drawRoundRect(ctx, 466, 60, 170, 52, 26); ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 24px sans-serif"; ctx.fillText("连续 " + stats.streak + " 天", 495, 95);
    ctx.font = "bold 38px sans-serif"; ctx.fillText(state.studentName || "AWL 打卡学习者", 44, 195);

    drawRoundRect(ctx, 44, 232, 592, 146, 24); ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fill();
    var cols = [{ num: String(sessionCount), lbl: "今日答题" },
      { num: stats.mastered + "/570", lbl: "已掌握词数" },
      { num: sessionAcc + "%", lbl: "正确率" }];
    cols.forEach(function (col, i) {
      var cx = 142 + i * 198;
      ctx.fillStyle = "#ffffff"; ctx.font = "bold 40px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(col.num, cx, 298);
      ctx.font = "22px sans-serif"; ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillText(col.lbl, cx, 342);
    });
    ctx.textAlign = "left";

    drawRoundRect(ctx, 44, 412, 592, 390, 28); ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.fillStyle = c1; ctx.font = "bold 22px sans-serif"; ctx.fillText("今日精选学术词", 76, 462);
    ctx.fillStyle = "#0f172a"; ctx.font = "bold 48px sans-serif"; ctx.fillText(fw.w, 76, 524);
    var wordWidth = ctx.measureText(fw.w).width;
    ctx.fillStyle = "#64748b"; ctx.font = "26px sans-serif"; ctx.fillText(fw.ipa, 76 + wordWidth + 18, 522);
    ctx.fillStyle = "#334155"; ctx.font = "bold 26px sans-serif";
    var afterZh = wrapText(ctx, fw.pos + " " + fw.zh, 76, 574, 524, 36, 2);
    ctx.fillStyle = "#0f172a"; ctx.font = "24px sans-serif";
    var afterEx = wrapText(ctx, fw.ex, 76, afterZh + 20, 524, 34, 3);
    ctx.fillStyle = "#64748b"; ctx.font = "23px sans-serif";
    wrapText(ctx, fw.exZh, 76, afterEx + 12, 524, 32, 2);

    ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.font = "22px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("Academic Word List · 570 粗体母词全覆盖", width / 2, 855);
    ctx.textAlign = "left";

    try {
      var link = document.createElement("a");
      link.download = "AWL打卡_" + Study.todayKey() + ".png";
      link.href = canvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      Study.UI.toast("打卡海报已生成并下载");
    } catch (e) {
      Study.UI.toast("海报生成失败：" + e.message);
    }
  }

  /* ---------------- 单词详情弹窗 ---------------- */
  function openWordModal(w, canRemove) {
    var item = Study.WORD_MAP.get(w);
    if (!item) return;
    var isStarred = Study.getState().starred.indexOf(item.w) >= 0;
    APP.wordbook.modal = item;
    APP.review.modal = item;
    modalRoot.innerHTML = '<div class="modal-mask" data-act="close-modal">' +
      '<div class="modal-sheet" data-stop="1">' +
        '<div class="modal-head"><div><div class="modal-w">' + esc(item.w) + '</div>' +
          '<div class="muted">' + esc(item.ipa) + ' · ' + esc(item.pos) + ' · Unit ' + item.unit + '</div></div>' +
          '<div class="modal-acts"><span class="speak-pill" data-act="modal-speak-word">🔊 发音</span>' +
          '<span class="modal-star" data-act="modal-star">' + (isStarred ? "★" : "☆") + '</span></div></div>' +
        '<div class="modal-zh">' + esc(item.zh) + '</div>' +
        '<div class="modal-ex"><div class="ex-en">' + tokenHtml(Study.splitSentenceTokens(item.ex, item.w, false)) + '</div>' +
          '<div class="ex-zh">' + esc(item.exZh) + '</div>' +
          '<span class="speak-pill" data-act="modal-speak-ex" style="margin-top:6px">🔊 朗读例句</span></div>' +
        '<div class="modal-meta"><div><span class="meta-k">常用学术搭配：</span>' + esc(item.colloc) + '</div>' +
          '<div><span class="meta-k">PDF 同族衍生词：</span>' + esc(item.fam === "-" ? "无变形（独立词）" : item.fam) + '</div></div>' +
        (canRemove ? '<button class="outline-btn" data-act="remove-wrong">移出错题本</button>' : '') +
        '<button class="outline-btn" data-act="close-modal">关闭</button>' +
      '</div></div>';
  }

  function closeModal() {
    modalRoot.innerHTML = "";
    APP.wordbook.modal = null;
    APP.review.modal = null;
  }

  /* ---------------- 路由与渲染 ---------------- */
  function render() {
    var r = parseHash();
    var isSub = r.path === "session" || r.path === "checkin";
    topbar.hidden = !isSub;
    tabbar.hidden = isSub;
    topbarTitle.textContent = r.path === "session" ? "背诵练习" : "打卡卡片";

    if (r.path === "session") {
      var key = (r.params.mode || "smart") + "|" + (r.params.scope || "");
      if (!APP.session || APP.sessionKey !== key) {
        APP.sessionKey = key;
        initSession(r.params.mode || "smart", r.params.scope || "");
      }
      renderSession();
    } else if (r.path === "wordbook") renderWordbook();
    else if (r.path === "review") renderReview();
    else if (r.path === "stats") renderStats();
    else if (r.path === "checkin") renderCheckin();
    else renderHome();

    var tabIcons = { home: "learn", wordbook: "wordbook", review: "review", stats: "stats" };
    Array.prototype.forEach.call(tabbar.querySelectorAll(".tab-item"), function (btn) {
      var active = btn.dataset.tab === r.path;
      btn.classList.toggle("active", active);
      var img = btn.querySelector("img");
      if (img) img.src = "assets/tabs/" + tabIcons[btn.dataset.tab] + (active ? "-active" : "") + ".png";
    });
    window.scrollTo(0, 0);
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-act]");
    var inSheet = !!e.target.closest("[data-stop]");
    if (inSheet && (!el || el.classList.contains("modal-mask"))) return;
    if (!el) return;
    var act = el.dataset.act;
    var s = APP.session;

    switch (act) {
      case "back": go("#home"); break;
      case "toggle-accent": {
        var state = Study.getState();
        state.accent = state.accent === "en-GB" ? "en-US" : "en-GB";
        Study.saveState(state);
        AudioPlayer.stop();
        Study.UI.toast(state.accent === "en-GB" ? "已切为英式发音" : "已切为美式发音");
        render();
        break;
      }
      case "start": go("#session?mode=" + encodeURIComponent(el.dataset.mode)); break;
      case "open-checkin": go("#checkin"); break;
      case "go-home": go("#home"); break;
      case "restart": initSession(s.baseMode, s.scopeOverride); render(); break;
      case "session-checkin":
        go("#checkin?sessionCount=" + s.queueLength + "&sessionAcc=" + s.accuracy);
        break;
      case "share":
        Study.UI.share("我刚完成 " + s.queueLength + " 词 AWL 学术词汇训练（正确率 " + s.accuracy + "%）！");
        break;
      case "share-checkin": {
        var st = Study.getSummaryStats();
        Study.UI.share("AWL 打卡：今日 " + st.todayDone + " 词，连续 " + st.streak + " 天！");
        break;
      }
      case "toggle-star": {
        var item = s.currentItem;
        if (!item) break;
        var starred = Study.toggleStar(item.w);
        s.isStarred = starred;
        Study.UI.toast(starred ? "已收藏" : "已取消收藏");
        render();
        break;
      }
      case "speak-word": if (s.currentItem) AudioPlayer.playAudio(s.currentItem.w); break;
      case "speak-sentence": if (s.currentItem) AudioPlayer.playAudio(s.currentItem.ex); break;
      case "choose": chooseOption(parseInt(el.dataset.idx, 10)); break;
      case "hint": {
        if (!s || s.answered) break;
        var lv = Math.min(s.currentItem.w.length - 1, s.hintLevel + 1);
        var prefix = s.currentItem.w.slice(0, lv);
        s.hintLevel = lv;
        s.spellInput = prefix;
        s.spellPlaceholder = prefix + "_".repeat(s.currentItem.w.length - lv);
        render();
        var input = document.getElementById("spellInput");
        if (input) input.focus();
        break;
      }
      case "give-up": giveUpSpell(); break;
      case "check-spell": checkSpell(); break;
      case "reveal": s.answered = true; s.flashRated = false; render(); break;
      case "rate": rateFlashcard(el.dataset.rate); break;
      case "submit-flash": {
        if (!s || !s.currentItem) break;
        var r0 = el.dataset.rate;
        Study.recordAnswer(s.currentItem.w, r0);
        if (r0 === "good") s.correctCount++;
        else { if (r0 === "bad") s.wrongSet.add(s.currentItem.w); requeueCurrent(); }
        loadQuestion(s.index + 1);
        render();
        break;
      }
      case "next": loadQuestion(s.index + 1); render(); break;
      case "set-filter":
        APP.wordbook.filter = el.dataset.f; APP.wordbook.limit = 60; renderWordbook(); break;
      case "load-more":
        APP.wordbook.limit += 80;
        document.getElementById("word-list").innerHTML = wordbookListHtml();
        break;
      case "open-modal":
        openWordModal(el.dataset.word, parseHash().path === "review" && APP.review.subtab === "wrong");
        break;
      case "close-modal": closeModal(); break;
      case "modal-speak-word": if (APP.wordbook.modal) AudioPlayer.playAudio(APP.wordbook.modal.w); break;
      case "modal-speak-ex": if (APP.wordbook.modal) AudioPlayer.playAudio(APP.wordbook.modal.ex); break;
      case "modal-star": {
        var m = APP.wordbook.modal;
        if (!m) break;
        var on = Study.toggleStar(m.w);
        Study.UI.toast(on ? "已收藏" : "已取消收藏");
        closeModal();
        if (parseHash().path === "review") renderReview();
        else renderWordbook();
        break;
      }
      case "remove-wrong": {
        var m2 = APP.wordbook.modal;
        if (!m2) break;
        Study.removeWrong(m2.w);
        Study.UI.toast("已移出错题本");
        closeModal();
        renderReview();
        break;
      }
      case "switch-subtab": APP.review.subtab = el.dataset.tab; renderReview(); break;
      case "start-quiz":
        go("#session?mode=smart&scope=" + (APP.review.subtab === "wrong" ? "wrong" : "starred"));
        break;
      case "export": Study.UI.copy(JSON.stringify(Study.getState()), "进度已复制到剪贴板"); break;
      case "import":
        Study.UI.readClipboard(function (text) {
          try {
            var parsed = JSON.parse(text);
            if (!parsed || typeof parsed !== "object" || !parsed.records) {
              Study.UI.toast("剪贴板中没有有效备份"); return;
            }
            Study.saveState(Object.assign(Study.getState(), parsed));
            renderStats();
            Study.UI.toast("学习进度已恢复");
          } catch (err) { Study.UI.toast("备份格式无效"); }
        });
        break;
      case "reset":
        Study.UI.confirm("确认清空", "确定要清空全部学习记录、错题本和收藏夹吗？", function () {
          Study.resetState(); renderStats(); Study.UI.toast("已清空记录");
        }, true);
        break;
      case "set-theme": APP.checkin.theme = el.dataset.t || "green"; renderCheckin(); break;
      case "save-poster": savePoster(); break;
    }
  });

  document.addEventListener("input", function (e) {
    var el = e.target.closest("[data-input]");
    if (!el) return;
    var key = el.dataset.input;
    if (key === "query") {
      APP.wordbook.query = el.value;
      APP.wordbook.limit = 60;
      var list = document.getElementById("word-list");
      if (list) list.innerHTML = wordbookListHtml();
    } else if (key === "name") {
      var state = Study.getState();
      state.studentName = el.value;
      Study.saveState(state);
      var nameEl = view.querySelector(".user-name");
      if (nameEl) nameEl.textContent = el.value || "AWL 打卡学习者";
    } else if (key === "spell" || el.id === "spellInput") {
      if (APP.session) APP.session.spellInput = el.value;
    }
  });

  document.addEventListener("change", function (e) {
    var el = e.target.closest("[data-select]");
    if (!el) return;
    var key = el.dataset.select;
    var state = Study.getState();
    if (key === "scope") { state.scope = el.value; Study.saveState(state); renderHome(); }
    else if (key === "goal") { state.dailyGoal = parseInt(el.value, 10) || 20; Study.saveState(state); renderHome(); }
    else if (key === "unit") { APP.wordbook.unitIndex = parseInt(el.value, 10) || 0; APP.wordbook.limit = 60; renderWordbook(); }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.id === "spellInput") { e.preventDefault(); checkSpell(); }
  });

  Array.prototype.forEach.call(tabbar.querySelectorAll(".tab-item"), function (btn) {
    btn.addEventListener("click", function () { go("#" + btn.dataset.tab); });
  });

  window.addEventListener("hashchange", render);
  render();
})();
