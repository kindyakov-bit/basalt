/* Web UI language support.
   The selected locale dictionary (i18n-<code>.js) is loaded synchronously while
   the page parses, so the deferred app.js/monitor.js always see BTI18N ready.
   English is loaded first as the fallback; adding a language is one new
   dictionary file plus one LOCALES entry below. */
'use strict';
(function () {
  var LOCALES = [
    { code: 'en', label: 'English' },
    { code: 'ru', label: 'Русский' },
    { code: 'zh', label: '简体中文' },
    { code: 'es', label: 'Español' },
    { code: 'de', label: 'Deutsch' },
    { code: 'fr', label: 'Français' },
    { code: 'pt', label: 'Português (BR)' }
  ];
  var TAGS = { en: 'en-US', ru: 'ru-RU', zh: 'zh-CN', es: 'es-ES', de: 'de-DE', fr: 'fr-FR', pt: 'pt-BR' };
  function supported(code) {
    return code && LOCALES.some(function (l) { return l.code === code; }) ? code : null;
  }
  function detectLang() {
    var stored = null;
    try { stored = localStorage.getItem('basalt-lang'); } catch (e) { /* private mode */ }
    if (supported(stored)) return stored;
    var nav = ((navigator && navigator.language) || 'en').toLowerCase();
    return supported(nav.split('-')[0]) || 'en';
  }
  var LANG = detectLang();
  document.write('<script src="web/i18n-en.js"><\/script>');
  if (LANG !== 'en') document.write('<script src="web/i18n-' + LANG + '.js"><\/script>');

  function allLocales() { return window.BASALT_LOCALES || {}; }
  function dict() { var a = allLocales(); return a[LANG] || a.en || { strings: {}, states: {} }; }
  function enDict() { return allLocales().en || { strings: {}, states: {} }; }

  window.BTI18N = {
    lang: LANG,
    tag: TAGS[LANG] || 'en-US',
    t: function (key, params) {
      var d = dict(), e = enDict();
      var s = (d.strings && d.strings[key]) || (e.strings && e.strings[key]) || key;
      if (params) s = s.replace(/\{(\w+)\}/g, function (m, k) { return params[k] != null ? params[k] : m; });
      return s;
    },
    stateLabel: function (state) {
      var d = dict(), e = enDict();
      var label = (d.states && d.states[state]) || (e.states && e.states[state]);
      if (label) return label;
      var base = state || 'idle';
      return base.charAt(0).toUpperCase() + base.slice(1);
    },
    num: function (v, digits) {
      return new Intl.NumberFormat(this.tag, { minimumFractionDigits: digits || 0, maximumFractionDigits: digits || 0 }).format(v);
    },
    date: function (ts, opts) { return new Date(ts).toLocaleDateString(this.tag, opts); }
  };

  function ensureSelect() {
    var sel = document.getElementById('basalt-lang');
    if (!sel) return; // the markup is in the page; nothing to do before <body> is parsed
    sel.className = 'langsel';
    sel.setAttribute('aria-label', 'Language');
    if (!sel.options.length) {
      LOCALES.forEach(function (l) {
        var op = document.createElement('option');
        op.value = l.code;
        op.textContent = l.label;
        sel.appendChild(op);
      });
    }
    sel.value = LANG;
    if (!sel.dataset.bound) {
      sel.dataset.bound = '1';
      sel.addEventListener('change', function () {
        try { localStorage.setItem('basalt-lang', sel.value); } catch (e) { /* private mode */ }
        location.reload();
      });
    }
  }

  function applyStatic() {
    document.documentElement.lang = TAGS[LANG] || LANG;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      if (el.childNodes.length === 1 && el.firstChild.nodeType === 3) {
        el.textContent = window.BTI18N.t(el.getAttribute('data-i18n'));
        el.dataset.i18nDone = '1';
      }
    });
    ['title', 'placeholder', 'aria-label'].forEach(function (attr) {
      document.querySelectorAll('[data-i18n-' + attr + ']').forEach(function (el) {
        el.setAttribute(attr, window.BTI18N.t(el.getAttribute('data-i18n-' + attr)));
      });
    });
    // Fallback for mixed-content static labels without data-i18n: match the
    // English text exactly. Request/log content areas are never touched.
    var enStrings = enDict().strings || {}, byText = {};
    Object.keys(enStrings).forEach(function (k) { if (!(enStrings[k] in byText)) byText[enStrings[k]] = k; });
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (p.closest('script,style,select,option,#log,#d-body,#ticker-t,#rows,[data-i18n-done]')) return NodeFilter.FILTER_REJECT;
        return node.nodeValue.trim() && byText[node.nodeValue.trim()] ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var m = node.nodeValue.match(/^(\s*)([\s\S]*?)(\s*)$/);
      var key = m && byText[m[2]];
      if (key) node.nodeValue = m[1] + window.BTI18N.t(key) + m[3];
    });
  }

  document.documentElement.lang = TAGS[LANG] || LANG;
  ensureSelect();
  document.addEventListener('DOMContentLoaded', function () {
    ensureSelect();
    applyStatic();
  });
})();
