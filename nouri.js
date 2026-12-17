/* أدوات مشتركة: الصوت، المؤثرات، حفظ التقدّم، أسئلة الاختيار من متعدد */
(function (N) {
  var IMG = (window.NOURI_IMG || '');
  N.img = function (f) { return IMG + f; };

  /* صوت نوري: مقاطع مسجّلة (Gemini TTS من Google AI Studio)، وصوت الجهاز احتياطًا لما لا مقطع له */
  var VBASE = (window.NOURI_VOICE || 'audio/'), vq = [], vcur = null, vtok = 0;
  function vkey(s) { return s.replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[^\u0621-\u064A0-9A-Za-z ]/g, ' ').replace(/\s+/g, ' ').replace(/^ | $/g, ''); }
  function vsplit(t) {
    t = String(t).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    var out = [], re = /[.!؟?…]+(\s+|$)/g, last = 0, m;
    while ((m = re.exec(t))) { out.push(t.slice(last, m.index + m[0].length)); last = m.index + m[0].length; if (!m[0].length) re.lastIndex++; }
    if (last < t.length) out.push(t.slice(last));
    return out.map(function (s) { return s.trim(); }).filter(function (s) { return /[\u0621-\u064A]/.test(s); });
  }
  function ttsSay(text, done) {
    try {
      if (!('speechSynthesis' in window)) return done();
      var u = new SpeechSynthesisUtterance(text.replace(/[()«»]/g, ''));
      u.lang = 'ar-SA'; u.rate = 0.9;
      var vs = speechSynthesis.getVoices().filter(function (v) { return /^ar/i.test(v.lang); });
      if (vs.length) u.voice = vs[0];
      u.onend = done; u.onerror = done; speechSynthesis.speak(u);
    } catch (e) { done(); }
  }
  function vnext(tok) {
    if (tok !== vtok || !vq.length) return;
    var s = vq.shift(), V = N.VOICE || {}, f = V[vkey(s)], go = function () { vnext(tok); };
    if (f) {
      try { vcur = new Audio(VBASE + f); vcur.onended = go; vcur.onerror = function () { ttsSay(s, go); }; var p = vcur.play(); if (p && p.catch) p.catch(function () { ttsSay(s, go); }); }
      catch (e) { ttsSay(s, go); }
    } else ttsSay(s, go);
  }
  N.speak = function (text) {
    vtok++; vq = [];
    try { if (vcur) { vcur.pause(); vcur = null; } } catch (e) { }
    try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { }
    var V = N.VOICE || {}, whole = vkey(String(text).replace(/<[^>]+>/g, ' '));
    vq = V[whole] ? [String(text)] : vsplit(text);
    vnext(vtok);
  };

  /* مؤثرات صوتية مولدة برمجيًا (لا تحتاج ملفات) */
  var ctx = null;
  function tone(freqs, dur, type, vol) {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      var t = ctx.currentTime;
      freqs.forEach(function (f, i) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + i * dur);
        g.gain.exponentialRampToValueAtTime(vol || 0.18, t + i * dur + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (i + 1) * dur);
        o.connect(g); g.connect(ctx.destination); o.start(t + i * dur); o.stop(t + (i + 1) * dur + 0.05);
      });
    } catch (e) { }
  }
  N.sfx = {
    ok: function () { tone([660, 880, 1175], 0.11, 'triangle'); },
    no: function () { tone([220, 160], 0.16, 'sawtooth', 0.08); },
    tap: function () { tone([520], 0.05, 'square', 0.05); },
    win: function () { tone([523, 659, 784, 1047, 1319], 0.13, 'triangle'); },
    zap: function () { tone([1200, 900, 1500], 0.05, 'square', 0.06); }
  };

  /* حفظ تقدم التلميذ (نموذج التلميذ في نظام التدريس الذكي) */
  N.store = {
    get: function () { try { return JSON.parse(localStorage.getItem('nouri_progress') || '{}'); } catch (e) { return {}; } },
    set: function (k, v) { try { var d = N.store.get(); d[k] = v; localStorage.setItem('nouri_progress', JSON.stringify(d)); } catch (e) { } }
  };
  /* المهارات التي أخطأ فيها التلميذ في الاختبار التشخيصي */
  N.weakSkills = function () {
    var d = N.store.get(); if (!d.diag || !d.diag.skills) return null;
    return Object.keys(d.diag.skills).filter(function (k) { return d.diag.skills[k] < 1; });
  };

  N.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* رسومات دوائر صغيرة للأسئلة (SVG) */
  N.svg = function (kind) {
    var bat = '<g><rect x="20" y="52" width="70" height="36" rx="6" fill="#222c3c"/><rect x="20" y="52" width="22" height="36" rx="6" fill="#d9a33a"/><rect x="90" y="62" width="7" height="16" rx="2" fill="#9aa"/><text x="80" y="76" font-size="16" fill="#fff" font-weight="700">−</text><text x="27" y="76" font-size="16" fill="#222" font-weight="700">+</text></g>';
    var bulbOn = '<g><circle cx="190" cy="40" r="22" fill="#ffe27a" stroke="#e0b21a" stroke-width="2"/><circle cx="190" cy="40" r="34" fill="#ffe27a" opacity=".35"/><rect x="180" y="60" width="20" height="16" fill="#9aa4b2"/></g>';
    var bulbOff = '<g><circle cx="190" cy="40" r="22" fill="#eef2f7" stroke="#9aa4b2" stroke-width="2"/><rect x="180" y="60" width="20" height="16" fill="#9aa4b2"/></g>';
    var w = 'stroke="#d0392b" stroke-width="5" fill="none" stroke-linecap="round"', b = 'stroke="#2563eb" stroke-width="5" fill="none" stroke-linecap="round"';
    var s = '';
    if (kind === 'c_full') s = bat + bulbOn + '<path d="M20 70 C0 70 0 110 60 110 L 184 110 L184 76" ' + w + '/><path d="M97 70 L150 70 C170 70 196 90 196 76" ' + b + '/>';
    if (kind === 'c_one') s = bat + bulbOff + '<path d="M97 70 L150 70 C170 70 196 90 196 76" ' + b + '/><path d="M184 76 L184 110 L120 110" ' + w + '/>';
    if (kind === 'c_none') s = bat + bulbOff;
    if (kind === 'c_series') s = '<g transform="translate(-40,0)">' + bat + '</g>' + '<g transform="translate(-40,0)">' + bulbOn + '</g>' + '<g transform="translate(30,0)">' + bulbOn + '</g>' + '<path d="M57 70 L120 70 C140 70 156 90 156 76" ' + b + '/><path d="M144 76 L144 100 L210 100 L210 76" ' + w + '/><path d="M226 76 L226 116 L-10 116 L-10 70 L-20 70" ' + w + '/>';
    return '<svg viewBox="-30 0 290 130" width="100%" height="110" role="img" aria-label="دائرة كهربائية">' + s + '</svg>';
  };

  /* لعبة الفرز: المس البطاقة ثم المس الصندوق (أو اسحبها) */
  N.sorter = function (el, items, bins, done) {
    var sel = null, left = items.length;
    el.innerHTML = '<div class="sort-items">' + items.map(function (it, k) {
      return '<button class="sitem" type="button" data-k="' + k + '"><img src="' + N.img(it.img) + '" alt="" /><span>' + N.esc(it.name) + '</span></button>';
    }).join('') + '</div><div class="sort-bins">' + bins.map(function (b) {
      return '<button class="sbin" type="button" data-id="' + b.id + '" style="--bc:' + (b.color || '#14a7b8') + '"><b>' + N.esc(b.name) + '</b><div class="got"></div></button>';
    }).join('') + '</div><div class="fb" id="sfb"></div>';
    var fb = el.querySelector('#sfb');
    function pick(btn) { if (sel) sel.classList.remove('picked'); sel = btn; btn.classList.add('picked'); N.sfx.tap(); N.speak(items[+btn.dataset.k].name); }
    function drop(bin) {
      if (!sel) { fb.className = 'fb show bad'; fb.textContent = 'اختر بطاقة أولًا، ثم المس الصندوق.'; return; }
      var it = items[+sel.dataset.k];
      if (it.bin === bin.dataset.id) {
        var im = document.createElement('img'); im.src = N.img(it.img); im.className = 'pop'; bin.querySelector('.got').appendChild(im);
        sel.remove(); sel = null; left--; N.sfx.ok();
        fb.className = 'fb show good'; fb.textContent = '✓ ' + (it.why || 'أحسنت!');
        if (!left && done) setTimeout(done, 600);
      } else {
        N.sfx.no(); fb.className = 'fb show bad'; fb.textContent = '✗ ' + (it.hint || 'فكّر مرة أخرى.');
        bin.classList.add('shake'); setTimeout(function () { bin.classList.remove('shake'); }, 400);
      }
    }
    el.querySelectorAll('.sitem').forEach(function (b) {
      b.onclick = function () { pick(b); };
      b.draggable = true; b.ondragstart = function () { pick(b); };
    });
    el.querySelectorAll('.sbin').forEach(function (b) {
      b.onclick = function () { drop(b); };
      b.ondragover = function (e) { e.preventDefault(); }; b.ondrop = function (e) { e.preventDefault(); drop(b); };
    });
  };

  /* محرّك أسئلة الاختيار من متعدد مع تغذية راجعة فورية */
  N.quizRunner = function (el, qs, opts) {
    opts = opts || {}; var i = 0, score = 0, answers = [];
    function render() {
      var q = qs[i];
      var media = q.img ? '<img class="qimg" src="' + N.img(q.img) + '" alt="" />' : (q.svg && typeof q.svg === 'string' ? N.svg(q.svg) : '');
      el.innerHTML = '<div class="row" style="justify-content:space-between"><span class="tag">' + (opts.label || 'سؤال') + ' ' + (i + 1) + ' من ' + qs.length + '</span>' +
        (q.lv ? '<span class="tag">' + '★'.repeat(q.lv) + ' ' + (N.levels ? N.levels[q.lv] : '') + '</span>' : '') + '</div>' +
        '<div class="prog" style="margin:10px 0"><i style="width:' + (i / qs.length * 100) + '%"></i></div>' +
        '<h2 style="font-size:26px;margin-top:8px">' + N.esc(q.q) + ' <button class="speak" type="button" id="say">🔊 اسمع</button></h2>' + media +
        '<div class="opts">' + q.o.map(function (o, k) {
          var im = q.oi && q.oi[k] ? '<img src="' + N.img(q.oi[k]) + '" alt="" />' : (Array.isArray(q.svg) ? N.svg(q.svg[k]) : '');
          return '<button class="opt" type="button" data-k="' + k + '">' + im + '<span>' + N.esc(o) + '</span></button>';
        }).join('') + '</div><div class="fb" id="fb"></div>' + (opts.diag ? '' : '<div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn" id="next" type="button" disabled="disabled">التالي ←</button></div>');
      el.querySelector('#say').onclick = function () { N.speak(q.q + '. ' + q.o.join('، أو ')); };
      el.querySelectorAll('.opt').forEach(function (b) {
        b.onclick = function () {
          if (opts.diag) {           /* الاختبار التشخيصي: لا نكشف الصواب، نسجّل وننتقل */
            if (answers[i] !== undefined) return;
            answers[i] = +b.dataset.k; if (answers[i] === q.a) score++;
            b.classList.add('sel'); N.sfx.tap();
            setTimeout(function () { i++; if (i < qs.length) render(); else opts.done && opts.done(score, answers); }, 550);
            return;
          }
          if (el.querySelector('.opt.good,.opt.bad') && !opts.retry) return;
          var k = +b.dataset.k, ok = k === q.a;
          if (answers[i] === undefined) { answers[i] = k; if (ok) score++; }
          b.classList.add(ok ? 'good' : 'bad');
          if (!ok && !opts.retry) el.querySelectorAll('.opt')[q.a].classList.add('good');
          var fb = el.querySelector('#fb');
          fb.className = 'fb show ' + (ok ? 'good' : 'bad');
          fb.textContent = (ok ? '✓ أحسنت! ' : (opts.retry ? '✗ حاول مرة أخرى. ' : '✗ الإجابة الصحيحة: ' + q.o[q.a] + '. ')) + (q.fb || '');
          ok ? N.sfx.ok() : N.sfx.no();
          if (ok || !opts.retry) el.querySelector('#next').disabled = false;
        };
      });
      if (!opts.diag) el.querySelector('#next').onclick = function () { i++; if (i < qs.length) render(); else opts.done && opts.done(score, answers); };
    }
    render();
  };
})(window.NOURI = window.NOURI || {});
