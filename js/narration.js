// 語音導覽：zh-TW／en-US 語音合成、逐句播報、字幕同步；沒有語音時改以閱讀速度推進字幕
export class Narrator {
  constructor(lang = 'zh') {
    this.lang = lang; this.rate = 1; this.voiceOn = true; this.voice = null; this.voices = []; this.lines = []; this.i = 0; this.playing = false; this.token = 0; this.onLine = this.onEnd = this.onState = this.onVoices = () => {};
    this.syn = window.speechSynthesis ?? null; if (this.syn) { const f = () => this.loadVoices(); f(); this.syn.addEventListener?.('voiceschanged', f); }
  }
  // 依目前語言挑選語音：中文優先 zh-TW，英文優先 en-US
  setLang(l) { this.stop(); this.lang = l; if (this.syn) this.loadVoices(); }
  loadVoices() {
    const all = this.syn.getVoices(), n = (v) => v.lang.replace('_', '-').toLowerCase(), en = this.lang === 'en';
    const best = all.filter((v) => en ? n(v) === 'en-us' : n(v) === 'zh-tw' || n(v).startsWith('zh-hant-tw') || n(v) === 'cmn-hant-tw'), rest = all.filter((v) => !best.includes(v) && (en ? /^en/.test(n(v)) : /^(zh|cmn)/.test(n(v)) && !/hk|yue/.test(n(v))));
    const score = (v) => (/natural|online|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/hsiaochen|meijia|美佳|曉臻|yating|hanhan|samantha|aria|jenny|zira/i.test(v.name) ? 1 : 0); best.sort((a, b) => score(b) - score(a));
    this.voices = [...best, ...rest]; this.hasBest = best.length > 0; let saved = null; try { saved = localStorage.getItem('gl-voice-' + this.lang); } catch {} this.voice = this.voices.find((v) => v.voiceURI === saved) ?? this.voices[0] ?? null; this.onVoices();
  }
  setVoice(uri) { this.voice = this.voices.find((v) => v.voiceURI === uri) ?? this.voice; try { localStorage.setItem('gl-voice-' + this.lang, uri); } catch {} this.restart(); }
  load(lines, at = 0) { this.stop(); this.lines = lines; this.i = at; this.onLine(at, lines[at] ?? ''); }
  play() { if (this.playing || !this.lines.length) return; if (this.i >= this.lines.length) this.i = 0; this.playing = true; this.onState(); this.speak(); }
  pause() { if (!this.playing) return; this.stop(); }
  stop() { this.token++; clearTimeout(this.timer); this.syn?.cancel(); const was = this.playing; this.playing = false; if (was) this.onState(); }
  restart() { if (this.playing) { this.token++; clearTimeout(this.timer); this.syn?.cancel(); this.speak(); } }
  setRate(r) { this.rate = r; this.restart(); }
  setVoiceOn(b) { this.voiceOn = b; this.restart(); }
  // 單句朗讀（人物對話用），會先暫停導覽
  say(text) { this.pause(); if (!this.voiceOn || !this.voice) return; this.syn.cancel(); this.syn.speak(this.utter(text)); }
  utter(text) { const u = new SpeechSynthesisUtterance(text.replace(/三章一Q/g, '三章一 Q')
    .replace(/PeoPo/g, 'Peopo').replace(/2L[、／]L[、／]M[、／]S/g, '兩L、L、M、S').replace(/NT\$([\d.]+) million/g, '$1 million Taiwan dollars')); u.lang = this.voice?.lang ?? (this.lang === 'en' ? 'en-US' : 'zh-TW'); u.voice = this.voice; u.rate = this.rate; return (this.current = u); }
  speak() {
    const k = ++this.token, text = this.lines[this.i]; this.onLine(this.i, text);
    const read = (text.length / (this.lang === 'en' ? 14.5 : 4.6) + 0.9) / this.rate * 1000;
    const next = () => { if (k !== this.token) return; clearTimeout(this.timer); this.token++; this.timer = setTimeout(() => { if (!this.playing) return; if (++this.i < this.lines.length) this.speak(); else { this.playing = false; this.onState(); this.onEnd(); } }, 260); };
    if (this.voiceOn && this.syn && this.voice) {
      const u = this.utter(text); let begun = false; u.onstart = () => { begun = true; }; u.onend = next; u.onerror = (e) => { if (k === this.token && e.error !== 'interrupted' && e.error !== 'canceled') { clearTimeout(this.timer); this.timer = setTimeout(next, read); } };
      // cancel 之後立刻 speak 在部分瀏覽器會被吃掉，稍作延遲
      setTimeout(() => { if (k === this.token) this.syn.speak(u); }, 60);
      this.timer = setTimeout(() => { if (k === this.token && !begun) next(); else this.timer = setTimeout(next, read * 1.6); }, read * 1.4 + 2500);
    } else this.timer = setTimeout(next, read);
  }
}
