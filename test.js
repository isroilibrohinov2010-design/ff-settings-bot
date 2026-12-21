/* Проверка генерации текстов и клавиатур без токена. Запуск: node test.js */
const b = require("./bot.js");
const { BRANDS } = b;

const MAX_CALLBACK_BYTES = 64;
const MAX_BUTTON_TEXT = 64;
const MAX_MESSAGE = 4096;
const MAX_COPY_TEXT = 256;
const MAX_BUTTONS = 100;

const errors = [];
const stats = { brands: 0, models: 0, keyboards: 0, buttons: 0, texts: 0, maxText: 0, maxButton: 0, maxCallback: 0 };

const bytes = (s) => Buffer.byteLength(s, "utf8");

function checkKeyboard(name, kb) {
  stats.keyboards++;
  if (!kb || !Array.isArray(kb.inline_keyboard)) {
    errors.push(name + ": нет inline_keyboard");
    return;
  }
  const rows = kb.inline_keyboard;
  if (!rows.length) errors.push(name + ": пустая клавиатура");
  if (rows.length > MAX_BUTTONS) errors.push(name + ": строк " + rows.length);
  let total = 0;
  for (const row of rows) {
    if (!Array.isArray(row) || !row.length) errors.push(name + ": пустая строка");
    for (const btn of row) {
      stats.buttons++;
      total++;
      if (!btn.text || !btn.text.trim()) errors.push(name + ": пустой текст кнопки");
      const tb = bytes(btn.text || "");
      if (tb > MAX_BUTTON_TEXT) errors.push(name + ": длинная кнопка " + tb + " байт: " + btn.text);
      stats.maxButton = Math.max(stats.maxButton, tb);
      if (btn.callback_data !== undefined) {
        const cb = bytes(btn.callback_data);
        stats.maxCallback = Math.max(stats.maxCallback, cb);
        if (cb > MAX_CALLBACK_BYTES) errors.push(name + ": callback_data " + cb + " байт: " + btn.callback_data);
        if (!/^(brands|search|b\|[a-z0-9]+|m\|[a-z0-9]+\|\d+|t\|(free|premium)\|[a-z0-9]+\|\d+|buy\|[a-z0-9]+\|\d+|adm\|(menu|stats|users|stars|grant))$/.test(btn.callback_data)) {
          errors.push(name + ": странный callback_data: " + JSON.stringify(btn.callback_data));
        }
        const parts = btn.callback_data.split("|");
        if (parts[0] === "b" && !BRANDS.some((x) => x.id === parts[1])) {
          errors.push(name + ": неизвестная марка в callback: " + btn.callback_data);
        }
        if ((parts[0] === "m" || parts[0] === "t" || parts[0] === "buy")) {
          const brandId = parts[0] === "m" ? parts[1] : parts[0] === "t" ? parts[2] : parts[1];
          const idx = Number(parts[0] === "m" ? parts[2] : parts[0] === "t" ? parts[3] : parts[2]);
          const brand = BRANDS.find((x) => x.id === brandId);
          if (!brand) errors.push(name + ": неизвестная марка в callback: " + btn.callback_data);
          else if (!Number.isInteger(idx) || idx < 0 || idx >= brand.models.length) {
            errors.push(name + ": плохой индекс модели: " + btn.callback_data);
          }
        }
      } else if (btn.copy_text) {
        const cl = [...(btn.copy_text.text || "")].length;
        if (cl > MAX_COPY_TEXT) errors.push(name + ": copy_text " + cl + " символов (лимит " + MAX_COPY_TEXT + ")");
      } else {
        errors.push(name + ": кнопка без действия: " + btn.text);
      }
    }
  }
  if (total > MAX_BUTTONS) errors.push(name + ": кнопок " + total);
}

function checkText(name, text) {
  stats.texts++;
  if (typeof text !== "string" || !text.trim()) {
    errors.push(name + ": пустой текст");
    return;
  }
  const len = [...text].length;
  stats.maxText = Math.max(stats.maxText, len);
  if (len > MAX_MESSAGE) errors.push(name + ": текст " + len + " символов (лимит " + MAX_MESSAGE + ")");
  if (/undefined|NaN|\[object/.test(text)) errors.push(name + ": мусор в тексте: " + text.slice(0, 120));
  // баланс простых HTML-тегов, которые разрешает Telegram
  const open = (text.match(/<(b|i|u|s|code|pre)>/g) || []).length;
  const close = (text.match(/<\/(b|i|u|s|code|pre)>/g) || []).length;
  if (open !== close) errors.push(name + ": непарные теги (" + open + "/" + close + ")");
  if (/<(?![biusc\/]|pre>)/.test(text)) errors.push(name + ": неэкранированный символ <");
}

// 1. стартовые клавиатуры
checkKeyboard("brandsKeyboard", b.brandsKeyboard());

// админ-меню
checkKeyboard("adminKeyboard", b.adminKeyboard("123456"));
checkText("adminMenuText", b.adminMenuText("123456"));
checkText("statsText", b.statsText());
checkText("usersText", b.usersText());
if (b.isAdmin("123456") !== false) errors.push("isAdmin без ADMIN_ID должен быть false");

// 2. все марки и модели
for (const brand of BRANDS) {
  stats.brands++;
  checkKeyboard("modelsKeyboard(" + brand.id + ")", b.modelsKeyboard(brand.id));
  checkText("header(" + brand.id + ")", "<b>" + brand.name + "</b> — " + brand.models.length + " моделей. Выбери свою:");
  brand.models.forEach((m, i) => {
    stats.models++;
    const tag = brand.id + "/" + i + " " + brand.name + " " + m[0];
    for (const tab of ["free", "premium"]) {
      for (const paid of [true, false]) {
        checkText(tag + " card " + tab + (paid ? " paid" : " free"), b.settingsCard(brand.id, i, paid, tab));
        checkKeyboard(tag + " kb " + tab + (paid ? " paid" : " free"), b.settingsKeyboard(brand.id, i, paid, tab));
      }
    }
    checkText(tag + " copy", b.copyText(brand.id, i, true));
  });
}

// 3. поиск: имитация того же фильтра, что в боте
const queries = ["a56", "13 pro max", "poco x6", "hot", "50", "x6", "s26", "note 12", "тут ничего"];
for (const q of queries) {
  const hits = [];
  BRANDS.forEach((brand) => brand.models.forEach((m, i) => {
    if ((brand.name + " " + m[0]).toLowerCase().includes(q.toLowerCase())) hits.push({ brand, i });
  }));
  if (hits.length) {
    checkKeyboard("search(" + q + ")", {
      inline_keyboard: hits.slice(0, 40).map((h) => [{
        text: (h.brand.name + " " + h.brand.models[h.i][0]).slice(0, 40) + " · " + h.brand.models[h.i][3] + " Гц",
        callback_data: "m|" + h.brand.id + "|" + h.i
      }])
    });
  }
}

// итог
console.log("марок: " + stats.brands + ", моделей: " + stats.models);
console.log("клавиатур: " + stats.keyboards + ", кнопок: " + stats.buttons + ", текстов: " + stats.texts);
console.log("самый длинный текст: " + stats.maxText + " символов (лимит 4096)");
console.log("самая длинная кнопка: " + stats.maxButton + " байт (лимит 64)");
console.log("самый длинный callback_data: " + stats.maxCallback + " байт (лимит 64)");

if (errors.length) {
  console.log("\nОШИБОК: " + errors.length);
  const seen = new Map();
  for (const e of errors) {
    const key = e.replace(/\([^)]*\)/g, "").replace(/\d+/g, "N");
    seen.set(key, (seen.get(key) || 0) + 1);
  }
  for (const [k, v] of seen) console.log("  x" + v + " " + k);
  console.log("\nПримеры:");
  for (const e of errors.slice(0, 25)) console.log("  " + e);
  process.exit(1);
} else {
  console.log("\nОшибок нет.");
}
