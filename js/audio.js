/* AWL web - 音频层：沿用当前 TTS 源
 * 单词/短语 -> 有道 dictvoice（type=1 英音 / type=2 美音）
 * 例句/整句 -> 预生成的 Edge TTS 音频（audio/us 或 audio/uk，随主页口音切换）
 * 浏览器兜底 -> Web Speech API，最后再退化为有道逐词朗读
 */
(function (global) {
  "use strict";

  var current = null;

  function clean(text) {
    return String(text == null ? "" : text).replace(/[\r\n]+/g, " ").trim();
  }

  function stop() {
    if (current) {
      try { current.pause(); current.currentTime = 0; } catch (e) {}
      current = null;
    }
    if (global.speechSynthesis) {
      try { global.speechSynthesis.cancel(); } catch (e) {}
    }
  }

  function playSrc(src, handlers) {
    stop();
    var audio = new Audio();
    current = audio;
    audio.preload = "auto";
    audio.src = src;
    audio.onended = function () {
      if (current === audio) current = null;
      if (handlers && handlers.onEnded) handlers.onEnded();
    };
    audio.onerror = function () {
      console.warn("[playAudio] 音频加载失败:", src);
      if (current === audio) current = null;
      if (handlers && handlers.onError) handlers.onError();
    };
    try {
      var p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(function (err) {
          console.warn("[playAudio] play() 被拒绝:", src, err);
          if (handlers && handlers.onError) handlers.onError();
        });
      }
    } catch (e) {
      if (handlers && handlers.onError) handlers.onError();
    }
  }

  function speak(text, accent) {
    stop();
    if (!global.speechSynthesis || !global.SpeechSynthesisUtterance) {
      wordByWord(text, accent);
      return;
    }
    var utter = new SpeechSynthesisUtterance(text);
    utter.lang = accent === "en-US" ? "en-US" : "en-GB";
    utter.rate = 0.95;
    utter.onend = function () {};
    utter.onerror = function () { wordByWord(text, accent); };
    try { global.speechSynthesis.speak(utter); } catch (e) { wordByWord(text, accent); }
  }

  function wordByWord(text, accent) {
    var type = accent === "en-US" ? 2 : 1;
    var words = String(text).replace(/[.,;:!?—–]/g, " ").split(/\s+/).filter(Boolean);
    var i = 0;
    function next() {
      if (i >= words.length) return;
      var w = words[i++];
      playSrc(
        "https://dict.youdao.com/dictvoice?audio=" + encodeURIComponent(w) + "&type=" + type,
        { onEnded: next, onError: next }
      );
    }
    if (words.length) next();
  }

  function findExample(text) {
    var words = Study.WORDS || [];
    for (var i = 0; i < words.length; i++) {
      if (clean(words[i].ex) === text) return words[i];
    }
    return null;
  }

  function playAudio(text) {
    var t = clean(text);
    if (!t) return;
    var accent = Study.getState().accent;
    var type = accent === "en-US" ? 2 : 1;
    var isSentence = /\s/.test(t);

    if (!isSentence) {
      playSrc("https://dict.youdao.com/dictvoice?audio=" + encodeURIComponent(t) + "&type=" + type, {
        onError: function () { speak(t, accent); }
      });
      return;
    }

    var item = findExample(t);
    if (!item) { speak(t, accent); return; }
    var id = ("0000" + item.id).slice(-4);
    var folder = accent === "en-US" ? "us" : "uk";
    var src = "audio/" + folder + "/ex-" + id + ".mp3";
    console.log("[playAudio] 本地例句音频:", src);
    playSrc(src, { onError: function () { speak(t, accent); } });
  }

  global.AudioPlayer = { playAudio: playAudio, stop: stop };
})(window);
