/* AWL web - 数据层：完整复刻小程序 utils/study.js 的逻辑，使用 localStorage 持久化 */
(function (global) {
  "use strict";

  var WORDS = global.AWL_WORDS || [];
  var WORD_MAP = new Map(WORDS.map(function (item) { return [item.w, item]; }));
  var TOTAL_UNITS = Math.ceil(WORDS.length / 20);
  var STORAGE_KEY = "awl_miniprogram_state_v1";

  var US_EQUIV = {
    analyse: ["analyze"], labour: ["labor"], licence: ["license"],
    maximize: ["maximise"], minimize: ["minimise"], utilize: ["utilise"],
    prioritize: ["prioritise"], focussed: ["focused"]
  };
  var IRREGULARS = {
    appendix: ["appendices"], criterion: ["criteria"], hypothesis: ["hypotheses"],
    phenomenon: ["phenomena"], thesis: ["theses"], undergo: ["underwent", "undergone"],
    underlie: ["underlay", "underlain", "underlying"], undertake: ["undertook", "undertaken"],
    seek: ["sought"], found: ["founded", "founding"], vary: ["varied", "varies", "varying"],
    rely: ["relied", "relies", "relying"], deny: ["denied", "denies", "denying"],
    imply: ["implied", "implies", "implying"], specify: ["specified", "specifies", "specifying"],
    justify: ["justified", "justifies", "justifying"], clarify: ["clarified", "clarifies", "clarifying"],
    identify: ["identified", "identifies", "identifying"], modify: ["modified", "modifies", "modifying"],
    unify: ["unified", "unifies", "unifying"]
  };

  function todayKey(offsetDays) {
    var d = new Date();
    d.setDate(d.getDate() + (offsetDays || 0));
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function defaultState() {
    return {
      records: {}, wrongBook: [], starred: [], dailyGoal: 20, accent: "en-GB",
      scope: "smart", history: {}, totalAnswered: 0, totalCorrect: 0,
      studentName: "AWL 打卡学习者"
    };
  }

  var cachedState = null;

  function getState() {
    if (cachedState) return cachedState;
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) cachedState = defaultState();
      else cachedState = Object.assign(defaultState(), JSON.parse(raw));
    } catch (e) {
      cachedState = defaultState();
    }
    return cachedState;
  }

  function saveState(next) {
    if (next) cachedState = next;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedState)); } catch (e) {}
    return cachedState;
  }

  function resetState() {
    cachedState = defaultState();
    return saveState(cachedState);
  }

  function getWordLevel(word) {
    var state = getState();
    return (state.records[word] && state.records[word].level) || 0;
  }

  function getStreakDays() {
    var state = getState();
    var streak = 0;
    for (var i = 0; i < 365; i++) {
      var k = todayKey(-i);
      if ((state.history[k] || 0) > 0) streak++;
      else if (i === 0) continue;
      else break;
    }
    return streak;
  }

  function getScopeWords(scopeOverride) {
    var state = getState();
    var scope = scopeOverride || state.scope;
    if (scope === "wrong") return state.wrongBook.map(function (w) { return WORD_MAP.get(w); }).filter(Boolean);
    if (scope === "starred") return state.starred.map(function (w) { return WORD_MAP.get(w); }).filter(Boolean);
    if (scope.indexOf("unit:") === 0) {
      var u = parseInt(scope.split(":")[1], 10);
      return WORDS.filter(function (item) { return item.unit === u; });
    }
    return WORDS;
  }

  function getScopeLabel(scopeOverride) {
    var state = getState();
    var scope = scopeOverride || state.scope;
    if (scope === "wrong") return "错题本专项";
    if (scope === "starred") return "收藏夹重点";
    if (scope.indexOf("unit:") === 0) return "Unit " + scope.split(":")[1] + " 单元";
    return "今日智能计划";
  }

  function getDueWords(pool) {
    var state = getState();
    var now = Date.now();
    return pool.filter(function (item) {
      var rec = state.records[item.w];
      return rec && rec.level > 0 && rec.level < 4 && rec.nextDue <= now;
    });
  }

  function pickQuestionMode(baseMode, word) {
    if (baseMode !== "smart") return baseMode;
    var lv = getWordLevel(word);
    if (lv === 0) return Math.random() < 0.5 ? "choice" : "flashcard";
    if (lv === 1) return Math.random() < 0.5 ? "context" : "choice";
    if (lv === 2) return Math.random() < 0.55 ? "context" : "spell";
    return Math.random() < 0.65 ? "spell" : "context";
  }

  function buildSessionQueue(mode, scopeOverride) {
    var state = getState();
    var scope = scopeOverride || state.scope;
    var pool = getScopeWords(scope);
    if (pool.length === 0) return [];
    var now = Date.now();
    var limit = scope.indexOf("unit:") === 0 ? pool.length : state.dailyGoal;

    var due = pool.filter(function (item) {
      var r = state.records[item.w];
      return r && r.level > 0 && r.nextDue <= now;
    });
    var unseen = pool.filter(function (item) { return getWordLevel(item.w) === 0; });
    var others = pool.filter(function (item) {
      var r = state.records[item.w];
      return r && r.level > 0 && r.nextDue > now;
    });
    var combined = due.concat(unseen, others).slice(0, limit);
    return combined.map(function (item) {
      return { item: item, qMode: pickQuestionMode(mode, item.w), retried: false };
    });
  }

  function recordAnswer(word, outcome) {
    var state = getState();
    var now = Date.now();
    var prev = state.records[word] || { level: 0, nextDue: now, correct: 0, wrong: 0, lastSeen: now };
    var level = prev.level;
    var intervals = [0, 12 * 3600e3, 2 * 86400e3, 5 * 86400e3, 14 * 86400e3];

    if (outcome === "good") { level = Math.min(4, level + 1); prev.correct++; state.totalCorrect++; }
    else if (outcome === "fuzzy") { level = Math.max(1, level); prev.correct++; }
    else { level = Math.max(0, level - 1); prev.wrong++; if (state.wrongBook.indexOf(word) < 0) state.wrongBook.unshift(word); }

    state.totalAnswered++;
    var tk = todayKey();
    state.history[tk] = (state.history[tk] || 0) + 1;
    state.records[word] = {
      level: level,
      nextDue: now + (outcome === "bad" ? 10 * 60e3 : intervals[level]),
      correct: prev.correct, wrong: prev.wrong, lastSeen: now
    };
    saveState(state);
  }

  function toggleStar(word) {
    var state = getState();
    var idx = state.starred.indexOf(word);
    var starred = idx < 0;
    if (idx >= 0) state.starred.splice(idx, 1);
    else state.starred.unshift(word);
    saveState(state);
    return starred;
  }

  function removeWrong(word) {
    var state = getState();
    state.wrongBook = state.wrongBook.filter(function (w) { return w !== word; });
    saveState(state);
  }

  function pickDistractors(targetItem, count) {
    count = count || 3;
    var distractors = [];
    var used = new Set([targetItem.zh]);
    var candidates = WORDS.filter(function (item) { return item.w !== targetItem.w; });
    var mainPos = targetItem.pos.split("/")[0].trim();
    var samePos = candidates.filter(function (c) { return c.pos.indexOf(mainPos) >= 0; });
    var pool = samePos.length >= 20 ? samePos : candidates;
    var guard = 0;
    while (distractors.length < count && guard < 200) {
      guard++;
      var pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick && !used.has(pick.zh)) { used.add(pick.zh); distractors.push(pick); }
    }
    var all = [{ zh: targetItem.zh, correct: true }].concat(distractors.map(function (d) { return { zh: d.zh, correct: false }; }));
    for (var i = all.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = all[i]; all[i] = all[j]; all[j] = t;
    }
    return all;
  }

  function escapeRegex(str) { return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  function buildWordRegex(w) {
    var variants = [w].concat(US_EQUIV[w] || []);
    var parts = [];
    variants.forEach(function (v) {
      parts.push(escapeRegex(v) + "(?:s|es|ed|d|ing|ly)?");
      if (v.length > 4 && v.endsWith("e")) parts.push(escapeRegex(v.slice(0, -1)) + "(?:ed|ing|es|s|ation|ations|able)?");
      if (v.length > 4 && v.endsWith("y")) parts.push(escapeRegex(v.slice(0, -1)) + "(?:ies|ied|ying)?");
    });
    if (IRREGULARS[w]) IRREGULARS[w].forEach(function (ir) { parts.push(escapeRegex(ir)); });
    return new RegExp("\\b(" + parts.join("|") + ")\\b", "gi");
  }

  function splitSentenceTokens(sentence, word, isBlank) {
    var rx = buildWordRegex(word);
    var tokens = [];
    var lastIdx = 0;
    var match;
    while ((match = rx.exec(sentence)) !== null) {
      if (match.index > lastIdx) tokens.push({ text: sentence.slice(lastIdx, match.index), isTarget: false });
      tokens.push({ text: isBlank ? "______" : match[0], isTarget: true });
      lastIdx = rx.lastIndex;
    }
    if (lastIdx < sentence.length) tokens.push({ text: sentence.slice(lastIdx), isTarget: false });
    if (tokens.length === 0) tokens.push({ text: sentence, isTarget: false });
    return tokens;
  }

  function isSpellMatch(targetWord, userInput) {
    var val = (userInput || "").trim().toLowerCase();
    var accepted = [targetWord].concat(US_EQUIV[targetWord] || []);
    return accepted.indexOf(val) >= 0;
  }

  function getSummaryStats() {
    var state = getState();
    var todayDone = state.history[todayKey()] || 0;
    var learned = WORDS.filter(function (item) { return getWordLevel(item.w) > 0; }).length;
    var mastered = WORDS.filter(function (item) { return getWordLevel(item.w) >= 4; }).length;
    var streak = getStreakDays();
    var acc = state.totalAnswered ? Math.round((state.totalCorrect / state.totalAnswered) * 100) : 100;
    return { totalWords: WORDS.length, todayDone: todayDone, dailyGoal: state.dailyGoal,
      learned: learned, mastered: mastered, streak: streak, accuracy: acc };
  }

  function getFeaturedCheckinWord() {
    var state = getState();
    var entries = Object.entries(state.records);
    if (entries.length > 0) {
      entries.sort(function (a, b) { return (b[1].lastSeen || 0) - (a[1].lastSeen || 0); });
      var recent = WORD_MAP.get(entries[0][0]);
      if (recent) return recent;
    }
    var dayNum = Math.floor(Date.now() / 86400000);
    return WORDS[dayNum % WORDS.length];
  }

  /* ---------- UI 兼容层：替代微信的 toast / modal / 剪贴板 ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2200);
  }

  function confirmDialog(title, content, onConfirm, danger) {
    var root = document.getElementById("modal-root");
    if (!root) return;
    root.innerHTML =
      '<div class="modal-mask"><div class="confirm-box">' +
      '<div class="confirm-title">' + title + '</div>' +
      '<div class="confirm-content">' + content + '</div>' +
      '<div class="confirm-actions">' +
      '<button class="outline-btn" data-confirm="no">取消</button>' +
      '<button class="' + (danger ? 'share-btn' : 'primary-btn') + '" data-confirm="yes" style="margin-top:0">确定</button>' +
      '</div></div></div>';
    root.querySelector('[data-confirm="no"]').onclick = function () { root.innerHTML = ""; };
    root.querySelector('[data-confirm="yes"]').onclick = function () { root.innerHTML = ""; if (onConfirm) onConfirm(); };
  }

  function copyText(text, okMsg) {
    var done = function () { toast(okMsg || "已复制到剪贴板"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { toast("复制失败，请手动选择文本"); }
    document.body.removeChild(ta);
  }
  function readClipboard(cb) {
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(cb).catch(function () {
        var val = prompt("请粘贴备份 JSON 文本：");
        if (val) cb(val);
      });
    } else {
      var val = prompt("请粘贴备份 JSON 文本：");
      if (val) cb(val);
    }
  }
  function shareText(title) {
    var url = location.href.split("#")[0];
    var text = title + " " + url;
    if (navigator.share) {
      navigator.share({ title: title, text: text, url: url }).catch(function () { copyText(text, "已复制分享文案"); });
    } else copyText(text, "已复制分享文案，可粘贴到微信群");
  }

  global.Study = {
    WORDS: WORDS, WORD_MAP: WORD_MAP, TOTAL_UNITS: TOTAL_UNITS,
    todayKey: todayKey, getState: getState, saveState: saveState, resetState: resetState,
    getWordLevel: getWordLevel, getStreakDays: getStreakDays, getScopeWords: getScopeWords,
    getScopeLabel: getScopeLabel, getDueWords: getDueWords, pickQuestionMode: pickQuestionMode,
    buildSessionQueue: buildSessionQueue, recordAnswer: recordAnswer, toggleStar: toggleStar,
    removeWrong: removeWrong, pickDistractors: pickDistractors, splitSentenceTokens: splitSentenceTokens,
    isSpellMatch: isSpellMatch, getSummaryStats: getSummaryStats, getFeaturedCheckinWord: getFeaturedCheckinWord,
    UI: { toast: toast, confirm: confirmDialog, copy: copyText, readClipboard: readClipboard, share: shareText }
  };
})(window);
