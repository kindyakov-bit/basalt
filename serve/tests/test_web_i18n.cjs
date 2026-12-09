"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const webDir = path.join(__dirname, "../web");
const codes = fs.readdirSync(webDir)
  .map(f => /^i18n-([a-z]+)\.js$/.exec(f))
  .filter(Boolean)
  .map(m => m[1])
  .sort();
assert.deepEqual(codes, ["de", "en", "es", "fr", "pt", "ru", "zh"]);

const locales = {};
{
  const ctx = { window: {} };
  for (const code of codes) vm.runInNewContext(fs.readFileSync(path.join(webDir, `i18n-${code}.js`), "utf8"), ctx);
  Object.assign(locales, ctx.window.BASALT_LOCALES);
}
const enKeys = Object.keys(locales.en.strings).sort();
assert.ok(enKeys.length > 200, `en dictionary too small: ${enKeys.length} keys`);
for (const code of codes) {
  assert.deepEqual(Object.keys(locales[code].strings).sort(), enKeys, `${code}: string keys differ from en`);
  assert.deepEqual(Object.keys(locales[code].states).sort(), Object.keys(locales.en.states).sort(), `${code}: state keys differ from en`);
  for (const [key, value] of Object.entries(locales[code].strings)) {
    assert.equal(typeof value, "string", `${code}.${key} is not a string`);
    assert.ok(value.length > 0, `${code}.${key} is empty`);
  }
}
for (const [key, value] of Object.entries(locales.en.strings)) {
  assert.ok(!value.includes("—"), `en.${key} uses an em dash`);
}

// The loader picks the locale from localStorage or the browser language and
// exposes BTI18N before the deferred app/monitor scripts run.
function loadLoader(navigatorLanguage) {
  const ctx = {
    console,
    navigator: { language: navigatorLanguage },
    localStorage: { getItem: () => null, setItem() {} },
    location: { reload() {} },
    NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
  };
  ctx.window = ctx;
  ctx.document = {
    documentElement: {},
    addEventListener() {},
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ options: [], dataset: {}, classList: { add() {} }, setAttribute() {}, appendChild() {} }),
    createTreeWalker: () => ({ nextNode: () => null }),
    write(src) {
      const file = /i18n-([a-z]+)\.js/.exec(src)[1];
      vm.runInNewContext(fs.readFileSync(path.join(webDir, `i18n-${file}.js`), "utf8"), ctx);
    },
  };
  vm.runInNewContext(fs.readFileSync(path.join(webDir, "i18n.js"), "utf8"), ctx);
  return ctx;
}
const ru = loadLoader("ru-RU");
assert.equal(ru.BTI18N.lang, "ru");
assert.equal(ru.BTI18N.t("hero.decode"), "Декод");
assert.equal(ru.BTI18N.stateLabel("idle"), "Простой");
assert.equal(ru.BTI18N.num(1606), (1606).toLocaleString("ru-RU"));
const de = loadLoader("de-DE");
assert.equal(de.BTI18N.lang, "de");
assert.equal(de.BTI18N.t("hero.decode"), "Dekodierung");
assert.equal(de.BTI18N.num(1606), "1.606");
const fallback = loadLoader("xx-YY");
assert.equal(fallback.BTI18N.lang, "en");
assert.equal(fallback.BTI18N.t("hero.decode"), "Decode");

console.log("Web i18n dictionaries and loader: passed");
