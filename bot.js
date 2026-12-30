/**
 * FF Settings Bot — Telegram-бот настроек Free Fire.
 * Токен берётся только из переменной окружения. На хостинге FadeHost
 * переменная TELEGRAM_BOT_TOKEN приходит ещё и как BOT_TOKEN.
 */
const fs = require("fs");
const path = require("path");
const { BRANDS } = require("./devices.js");

const TOKEN =
  process.env.TELEGRAM_BOT_TOKEN ||
  process.env.BOT_TOKEN ||
  process.env.TELEGRAM_TOKEN ||
  "";
const API = "https://api.telegram.org/bot" + TOKEN;
const PRICE_STARS = 30;
// Админы: ID из переменной ADMIN_ID — можно несколько через запятую.
const ADMIN_IDS = (process.env.ADMIN_ID || "")
  .split(/[,\s]+/)
  .map((s) => s.trim())
  .filter((s) => /^\d+$/.test(s));
const isAdmin = (id) => ADMIN_IDS.includes(String(id));
// На FadeHost папка /data сохраняется между деплоями. Локально пишем в ./data.
const DATA_DIR =
  process.env.DATA_DIR || (fs.existsSync("/data") ? "/data" : path.join(__dirname, "data"));
const DATA_FILE = path.join(DATA_DIR, "data.json");
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (e) {}

/* ---------- хранилище платных пользователей ---------- */
let db = { paid: {}, users: {}, testStars: {} };
try { db = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); } catch (e) { db = { paid: {}, users: {}, testStars: {} }; }
db.paid = db.paid || {};
db.users = db.users || {};
db.testStars = db.testStars || {};
function saveDb() {
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2)); } catch (e) { console.error("save:", e.message); }
}
const isPaid = (id) => Boolean(db.paid[String(id)]);

/* ---------- учёт пользователей ---------- */
function touchUser(from) {
  if (!from || from.is_bot) return;
  const id = String(from.id);
  const now = new Date().toISOString();
  const u = db.users[id] || { first: now };
  u.name = [from.first_name, from.last_name].filter(Boolean).join(" ") || "без имени";
  u.username = from.username || "";
  u.last = now;
  u.count = (u.count || 0) + 1;
  db.users[id] = u;
  saveDb();
}

function statsText() {
  const ids = Object.keys(db.users);
  const day = Date.now() - 864e5;
  const week = Date.now() - 7 * 864e5;
  const active24 = ids.filter((id) => Date.parse(db.users[id].last) > day).length;
  const active7 = ids.filter((id) => Date.parse(db.users[id].last) > week).length;
  const paidIds = Object.keys(db.paid);
  const real = paidIds.filter((id) => !db.paid[id].test);
  const test = paidIds.length - real.length;
  const stars = real.reduce((s, id) => s + (db.paid[id].amount || 0), 0);
  return (
    "📊 <b>Статистика</b>\n\n" +
    "Пользователей всего: <b>" + ids.length + "</b>\n" +
    "Активных за 24 часа: <b>" + active24 + "</b>\n" +
    "Активных за 7 дней: <b>" + active7 + "</b>\n\n" +
    "Премиум открыт: <b>" + paidIds.length + "</b>\n" +
    "• оплатили: <b>" + real.length + "</b>\n" +
    "• тестовых выдач: <b>" + test + "</b>\n" +
    "Заработано: <b>" + stars + " ⭐</b>"
  );
}

function usersText() {
  const list = Object.keys(db.users)
    .map((id) => ({ id, u: db.users[id] }))
    .sort((a, b) => Date.parse(b.u.last) - Date.parse(a.u.last))
    .slice(0, 15);
  if (!list.length) return "👥 Пока никто не писал боту.";
  return (
    "👥 <b>Последние пользователи</b>\n\n" +
    list.map((x, i) =>
      (i + 1) + ". " + x.u.name +
      (x.u.username ? " (@" + x.u.username + ")" : "") +
      " · <code>" + x.id + "</code>" +
      (isPaid(x.id) ? (db.paid[x.id].test ? " · тест" : " · ⭐") : "")
    ).join("\n") +
    "\n\nВсего: " + Object.keys(db.users).length
  );
}

/* ---------- настройки ---------- */
/* Ползунки чувствительности в Free Fire идут до 200. Свободный обзор — до 120. */
/* Значения собраны из гайдов на OB56 (декабрь 2026): обзор 170–195,
   каждый прицел на 10–20 ниже предыдущего, снайпер самый низкий. */
const BASE = {
  1: { general: 192, red: 184, x2: 170, x4: 152, sniper: 112, free: 120 },
  2: { general: 184, red: 176, x2: 162, x4: 146, sniper: 102, free: 116 },
  3: { general: 176, red: 168, x2: 154, x4: 140, sniper: 95, free: 112 }
};
const TIER_NAME = { 1: "Бюджетный", 2: "Средний класс", 3: "Флагман" };

const GRAPHICS = {
  1: "Графика «Плавно», тени выкл, FPS «Высокий». Экран 60 Гц держит ровный FPS. «Ускорение FPS» из OB56 не включай — телефон начнёт греться.",
  2: "Графика «Стандарт», тени выкл, FPS «Высокий». Холодный телефон — включи «Ускорение FPS» (90–120 FPS) из OB56.",
  3: "Графика «Ультра», тени вкл, FPS «Максимум» + «Ускорение FPS» из OB56. Флагман держит 120 FPS без просадок."
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));

function compute(tier, inch, hz) {
  const b = BASE[tier];
  const adj = (hz >= 144 ? -8 : hz >= 120 ? -5 : 0) + (inch >= 6.7 ? -5 : inch <= 5.2 ? 5 : 0);
  const c = (v) => clamp(v + adj, 20, 200);
  return {
    general: c(b.general),
    red: c(b.red),
    x2: c(b.x2),
    x4: c(b.x4),
    sniper: c(b.sniper),
    free: clamp(b.free + adj, 20, 120),
    fire: clamp(44 + (inch <= 5.2 ? 4 : 0) - (inch >= 6.7 ? 2 : 0), 36, 52),
    fireOpacity: 55,
    hud: inch >= 6.7 ? 88 : 100,
    graphics: GRAPHICS[tier]
  };
}

const BRAND_TIPS = {
  iphone: "Выключи «Адаптивную яркость» и режим энергосбережения — iPhone не будет резать FPS.",
  samsung: "В Game Booster выбери «Максимальная производительность» и отключи автооптимизацию.",
  poco: "Включи Turbo Game Mode в MIUI и закрепи память — POCO держит 90–120 FPS.",
  redmi: "Отключи экономию памяти и анимации в настройках разработчика.",
  xiaomi: "В Game Turbo поставь «Производительность» и заблокируй авто-яркость.",
  infinix: "Включи Game Mode и закрой фоновые приложения.",
  tecno: "Включи Game Space и очисти память перед матчем.",
  realme: "В Game Space включи Pro Gamer Mode и отключи уведомления.",
  oppo: "Включи игровой режим и God Mode в Game Space.",
  vivo: "Включи Ultra Game Mode и отключи энергосбережение.",
  iqoo: "Включи Monster Mode — телефон даст максимум FPS.",
  oneplus: "Включи Pro Gaming Mode и экран 120 Гц.",
  honor: "Включи «Режим игры» и отключи анимации интерфейса.",
  huawei: "Отключи энергосбережение и включи игровой режим в оптимизаторе.",
  motorola: "Выключи «Адаптивную батарею» — не будет падений FPS.",
  google: "Отключи «Адаптивную батарею» и Adaptive Connectivity.",
  gaming: "Включи X Mode / Game Space и обнови драйверы GPU.",
  other: "Закрой фоновые приложения и отключи энергосбережение."
};

function lifehacks(tier, inch, hz, brandId) {
  const list = [BRAND_TIPS[brandId] || BRAND_TIPS.other];
  if (tier === 1) list.push("Бюджетный телефон: графика «Плавно», тени выкл, FPS «Высокий».");
  if (tier === 2) list.push("Средний класс: графика «Стандарт», тени выкл, FPS «Высокий».");
  if (tier === 3) list.push("Флагман: графика «Ультра», FPS максимум.");
  if (hz >= 120) list.push("Экран " + hz + " Гц: включи максимальную частоту в настройках и «Ускорение FPS» из OB56.");
  if (hz === 60) list.push("Экран 60 Гц: не завышай чувствительность, будет дёргаться.");
  if (inch <= 5.5) list.push("Маленький экран: играй 3 пальца, огонь в правый верх.");
  if (inch >= 6.7) list.push("Большой экран: вынеси кнопку огня ближе к центру справа.");
  list.push("Проверь в тренировке: 10 выстрелов по дальней цели. Не попадаешь — сбавь 4x на 3–5.");
  list.push("Меняй по одному ползунку за матч, иначе не поймёшь, что помогло.");
  return list;
}

/* ---------- текст сообщений ---------- */
function deviceTitle(brandId, index) {
  const b = BRANDS.find((x) => x.id === brandId);
  const m = b.models[index];
  const name = m[0].toLowerCase().startsWith(b.name.toLowerCase()) ? m[0] : b.name + " " + m[0];
  return { brand: b, model: m, name };
}

function settingsCard(brandId, index, paid, tab) {
  const { brand, model, name } = deviceTitle(brandId, index);
  const c = compute(model[1], model[2], model[3]);
  const head = "<b>" + name + "</b>\n" +
    model[2] + "″ · " + model[3] + " Гц · " + TIER_NAME[model[1]] + "\n\n";
  let body;
  if (tab === "free") {
    body =
      "🎯 <b>Чувствительность</b>\n" +
      "Обзор: <b>" + c.general + "</b>\n" +
      "Красная точка: <b>" + c.red + "</b>\n" +
      "2x: <b>" + c.x2 + "</b>\n" +
      "4x: <b>" + c.x4 + "</b>\n" +
      "Снайпер: <b>" + c.sniper + "</b>\n" +
      "Свободный обзор (скользящий курсор): <b>" + c.free + "</b>\n\n" +
      "Ползунки в игре до 200, свободный обзор — до 120.\n\n" +
      "🔥 <b>Кнопка огня</b>\nРазмер: <b>" + c.fire + "</b> · место: справа, чуть выше центра.\n\n" +
      "💡 " + (BRAND_TIPS[brand.id] || BRAND_TIPS.other);
  } else if (!paid) {
    body =
      "🔒 <b>Премиум-настройки</b>\n\n" +
      "Открой за " + PRICE_STARS + " ⭐ и получи:\n" +
      "• свободный обзор и точные ползунки под модель\n" +
      "• прозрачность кнопки огня и размер HUD\n" +
      "• настройки графики под твой экран\n" +
      "• 5–7 лайфхаков под твою марку\n" +
      "• готовый текст для копирования\n\n" +
      "Звёзды списываются один раз — премиум остаётся навсегда.";
  } else {
    body =
      "🎯 <b>Точные настройки</b>\n" +
      "Обзор: <b>" + c.general + "</b>\n" +
      "Красная точка: <b>" + c.red + "</b>\n" +
      "2x: <b>" + c.x2 + "</b>\n" +
      "4x: <b>" + c.x4 + "</b>\n" +
      "Снайпер: <b>" + c.sniper + "</b>\n" +
      "Свободный обзор: <b>" + c.free + "</b>\n\n" +
      "⭐ <b>Только в премиуме</b>\n" +
      "Прозрачность кнопки огня: <b>" + c.fireOpacity + "</b>\n" +
      "Размер кнопок HUD: <b>" + c.hud + "</b>\n\n" +
      "🔥 <b>Кнопка огня</b>\nРазмер: <b>" + c.fire + "</b> · место: справа сверху.\n" +
      "Схема: 4 пальца, прыжок слева.\n\n" +
      "🎮 <b>Графика</b>\n" + c.graphics + "\n\n" +
      "💡 <b>Лайфхаки</b>\n" +
      lifehacks(model[1], model[2], model[3], brand.id).map((t, i) => (i + 1) + ". " + t).join("\n");
  }
  return head + body;
}

function copyText(brandId, index, paid) {
  const { brand, model, name } = deviceTitle(brandId, index);
  const c = compute(model[1], model[2], model[3]);
  const lines = [
    "Free Fire — настройки",
    name + " (" + model[2] + "″, " + model[3] + " Гц)",
    "",
    "Обзор: " + c.general,
    "Красная точка: " + c.red,
    "2x: " + c.x2,
    "4x: " + c.x4,
    "Снайпер: " + c.sniper,
    "Свободный обзор: " + c.free,
    "Кнопка огня (размер): " + c.fire
  ];
  if (paid) {
    lines.push("Прозрачность огня: " + c.fireOpacity, "Размер HUD: " + c.hud);
  }
  return lines.join("\n");
}

/* ---------- клавиатуры ---------- */
function brandsKeyboard() {
  const rows = [];
  for (let i = 0; i < BRANDS.length; i += 2) {
    const row = BRANDS.slice(i, i + 2).map((b) => ({ text: b.name, callback_data: "b|" + b.id }));
    rows.push(row);
  }
  rows.push([{ text: "🔎 Поиск по модели", callback_data: "search" }]);
  return { inline_keyboard: rows };
}

function modelsKeyboard(brandId) {
  const b = BRANDS.find((x) => x.id === brandId);
  const rows = [];
  b.models.forEach((m, i) => {
    const label = m[0].length > 26 ? m[0].slice(0, 25) + "…" : m[0];
    rows.push([{ text: label + " · " + m[3] + " Гц", callback_data: "m|" + brandId + "|" + i }]);
  });
  rows.push([{ text: "🔎 Поиск", callback_data: "search" }, { text: "🏠 Марки", callback_data: "brands" }]);
  return { inline_keyboard: rows };
}

function settingsKeyboard(brandId, index, paid, tab) {
  const rows = [
    [
      { text: tab === "free" ? "• Обычные •" : "Обычные", callback_data: "t|free|" + brandId + "|" + index },
      { text: tab === "premium" ? "• Премиум ⭐ •" : "Премиум ⭐", callback_data: "t|premium|" + brandId + "|" + index }
    ]
  ];
  rows.push([{ text: "📋 Скопировать", copy_text: { text: copyText(brandId, index, paid && tab === "premium") } }]);
  if (!paid) rows.push([{ text: "⭐ Открыть премиум за " + PRICE_STARS, callback_data: "buy|" + brandId + "|" + index }]);
  rows.push([
    { text: "📱 Другая модель", callback_data: "b|" + brandId },
    { text: "🏠 Марки", callback_data: "brands" }
  ]);
  return { inline_keyboard: rows };
}

/* ---------- админ-меню ---------- */
function adminKeyboard(userId) {
  const stars = db.testStars[String(userId)] || 0;
  return {
    inline_keyboard: [
      [
        { text: "📊 Статистика", callback_data: "adm|stats" },
        { text: "👥 Пользователи", callback_data: "adm|users" }
      ],
      [{ text: "⭐ +30 виртуальных (у меня: " + stars + ")", callback_data: "adm|stars" }],
      [{ text: "🎁 Открыть премиум себе (тест)", callback_data: "adm|grant" }],
      [{ text: "🏠 Марки", callback_data: "brands" }]
    ]
  };
}

function adminMenuText(userId) {
  const stars = db.testStars[String(userId)] || 0;
  return (
    "🛠 <b>Админ-меню</b>\n\n" +
    "Виртуальные звёзды: <b>" + stars + "</b>\n" +
    "Премиум для теста: <b>" + (isPaid(userId) ? (db.paid[String(userId)].test ? "открыт (тест)" : "открыт") : "нет") + "</b>\n\n" +
    "Виртуальные звёзды нужны только для рекламы и проверки оплаты. Реальные звёзды они не заменяют."
  );
}

/* ---------- Telegram API ---------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, payload, quiet) {
  const res = await fetch(API + "/" + method, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload || {})
  });
  const json = await res.json().catch(() => ({ ok: false }));
  if (!json.ok && !quiet) {
    // «message is not modified» — обычный ответ, когда нажали ту же кнопку.
    if (!/message is not modified/.test(json.description || "")) {
      console.error(method, JSON.stringify(json).slice(0, 300));
    }
  }
  return json;
}

const send = (chatId, text, keyboard) =>
  api("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: keyboard
  });

const edit = (chatId, messageId, text, keyboard) =>
  api("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: keyboard
  });

/* ---------- обработчики ---------- */
const waitingSearch = new Set();

async function onStart(msg) {
  const text =
    "Привет 👋 Я бот настроек <b>Free Fire</b>.\n\n" +
    "Найду настройки под твою модель: iPhone 5 → 18 Pro Max, Samsung, POCO, Redmi, Infinix, Tecno, realme, vivo и другие.\n\n" +
    "Есть два вида:\n" +
    "• обычные — бесплатно\n" +
    "• премиум за " + PRICE_STARS + " ⭐ — больше настроек и лайфхаки";
  await send(msg.chat.id, text, {
    inline_keyboard: [
      [{ text: "📱 Выбрать устройство", callback_data: "brands" }],
      [{ text: "🔎 Найти по названию", callback_data: "search" }],
      ...(isAdmin(msg.from.id) ? [[{ text: "🛠 Админ-меню", callback_data: "adm|menu" }]] : [])
    ]
  });
}

async function onCallback(q) {
  const chatId = q.message.chat.id;
  const messageId = q.message.message_id;
  const data = q.data || "";
  const parts = data.split("|");
  await api("answerCallbackQuery", { callback_query_id: q.id });

  if (data === "brands") {
    await edit(chatId, messageId, "Выбери марку телефона:", brandsKeyboard());
    return;
  }

  if (parts[0] === "adm") {
    if (!isAdmin(q.from.id)) {
      await send(chatId, "Админ-меню доступно только админу. Твой ID: <code>" + q.from.id + "</code>");
      return;
    }
    const action = parts[1];
    if (action === "menu") {
      await edit(chatId, messageId, adminMenuText(q.from.id), adminKeyboard(q.from.id));
      return;
    }
    if (action === "stats") {
      await edit(chatId, messageId, statsText(), adminKeyboard(q.from.id));
      return;
    }
    if (action === "users") {
      await edit(chatId, messageId, usersText(), adminKeyboard(q.from.id));
      return;
    }
    if (action === "stars") {
      db.testStars[String(q.from.id)] = (db.testStars[String(q.from.id)] || 0) + 30;
      saveDb();
      await edit(chatId, messageId, adminMenuText(q.from.id), adminKeyboard(q.from.id));
      return;
    }
    if (action === "grant") {
      const id = String(q.from.id);
      const balance = db.testStars[id] || 0;
      const already = db.paid[id];
      if (already) {
        await edit(chatId, messageId, "Премиум уже открыт.\n\n" + adminMenuText(q.from.id), adminKeyboard(q.from.id));
        return;
      }
      if (balance < PRICE_STARS) {
        await edit(chatId, messageId, "Не хватает виртуальных звёзд. Нужно " + PRICE_STARS + ", у тебя " + balance + ".\n\n" + adminMenuText(q.from.id), adminKeyboard(q.from.id));
        return;
      }
      db.testStars[id] = balance - PRICE_STARS;
      db.paid[id] = { date: new Date().toISOString(), amount: 0, currency: "XTR", test: true };
      saveDb();
      await edit(chatId, messageId, "✅ Премиум открыт тестом. Реальных звёзд не списано.\n\n" + adminMenuText(q.from.id), adminKeyboard(q.from.id));
      return;
    }
  }

  if (data === "search") {
    waitingSearch.add(chatId);
    await send(chatId, "Напиши модель или марку. Например: <b>A56</b>, <b>13 Pro Max</b>, <b>Poco X6</b>.");
    return;
  }

  if (parts[0] === "b") {
    const b = BRANDS.find((x) => x.id === parts[1]);
    if (!b) return;
    await edit(chatId, messageId, "<b>" + b.name + "</b> — " + b.models.length + " моделей. Выбери свою:", modelsKeyboard(b.id));
    return;
  }

  if (parts[0] === "m") {
    const brandId = parts[1];
    const index = Number(parts[2]);
    const paid = isPaid(q.from.id);
    await edit(chatId, messageId, settingsCard(brandId, index, paid, "free"), settingsKeyboard(brandId, index, paid, "free"));
    return;
  }

  if (parts[0] === "t") {
    const tab = parts[1];
    const brandId = parts[2];
    const index = Number(parts[3]);
    const paid = isPaid(q.from.id);
    await edit(chatId, messageId, settingsCard(brandId, index, paid, tab), settingsKeyboard(brandId, index, paid, tab));
    return;
  }

  if (parts[0] === "buy") {
    const brandId = parts[1];
    const index = Number(parts[2]);
    await api("sendInvoice", {
      chat_id: chatId,
      title: "Премиум-настройки Free Fire",
      description: "Точные ползунки, свободный обзор, HUD, графика и лайфхаки под твою модель. Оплата один раз.",
      payload: "premium|" + brandId + "|" + index,
      currency: "XTR",
      prices: [{ label: "Премиум", amount: PRICE_STARS }]
    });
    return;
  }
}

async function onPreCheckout(q) {
  await api("answerPreCheckoutQuery", { pre_checkout_query_id: q.id, ok: true });
}

async function onPayment(msg) {
  const sp = msg.successful_payment;
  db.paid[String(msg.from.id)] = { date: new Date().toISOString(), amount: sp.total_amount, currency: sp.currency, test: false };
  saveDb();
  const parts = String(sp.invoice_payload).split("|");
  const brandId = parts[1] && BRANDS.some((b) => b.id === parts[1]) ? parts[1] : BRANDS[0].id;
  const index = Number(parts[2]) || 0;
  await send(msg.chat.id, "✅ Премиум открыт навсегда! Спасибо ⭐", {
    inline_keyboard: [
      [{ text: "📱 Выбрать устройство", callback_data: "brands" }],
      [{ text: "Показать мои настройки", callback_data: "t|premium|" + brandId + "|" + index }]
    ]
  });
}

async function onText(msg) {
  const chatId = msg.chat.id;
  const text = (msg.text || "").trim();
  if (text === "/start" || text === "/help" || text === "/menu") return onStart(msg);

  if (text === "/id" || text === "/myid") {
    return send(chatId, "Твой ID: <code>" + msg.from.id + "</code>");
  }

  if (text === "/admin") {
    if (!isAdmin(msg.from.id)) {
      return send(
        chatId,
        "Ты не админ. Твой ID: <code>" + msg.from.id + "</code>" +
          (ADMIN_IDS.length ? "" : "\n\nПеременная ADMIN_ID пустая. Добавь этот ID в FadeHost → Settings → Environment variables как ADMIN_ID.")
      );
    }
    return send(chatId, adminMenuText(msg.from.id), adminKeyboard(msg.from.id));
  }

  if (!waitingSearch.has(chatId)) {
    return send(chatId, "Нажми «Выбрать устройство» или «Найти по названию».", {
      inline_keyboard: [
        [{ text: "📱 Выбрать устройство", callback_data: "brands" }],
        [{ text: "🔎 Найти по названию", callback_data: "search" }]
      ]
    });
  }

  waitingSearch.delete(chatId);
  const q = text.toLowerCase();
  if (q.length < 2) return send(chatId, "Слишком коротко. Напиши хотя бы 2 символа.");

  const hits = [];
  BRANDS.forEach((b) => b.models.forEach((m, i) => {
    const full = (b.name + " " + m[0]).toLowerCase();
    if (full.includes(q)) hits.push({ b, i, m });
  }));

  if (!hits.length) {
    return send(chatId, "Ничего не нашёл по запросу «" + text + "». Попробуй иначе или выбери марку.", brandsKeyboard());
  }

  const rows = hits.slice(0, 40).map((h) => [{
    text: (h.b.name + " " + h.m[0]).slice(0, 40) + " · " + h.m[3] + " Гц",
    callback_data: "m|" + h.b.id + "|" + h.i
  }]);
  await send(chatId, "Нашёл " + hits.length + ". Выбери модель:", { inline_keyboard: rows });
}

/* ---------- длинный опрос ---------- */
async function poll() {
  let offset = 0;
  let fails = 0;
  console.log("Бот запущен.");
  while (true) {
    try {
      const res = await api("getUpdates", { offset, timeout: 30, allowed_updates: ["message", "callback_query", "pre_checkout_query"] }, true);
      if (!res || !res.ok) {
        // Пауза перед следующей попыткой: без неё цикл забивает Telegram запросами.
        fails++;
        if (fails === 1 || fails % 10 === 0) {
          console.error("getUpdates:", (res && res.error_code) || "no response", (res && res.description) || "");
        }
        await sleep(Math.min(30000, 2000 * Math.min(fails, 15)));
        continue;
      }
      fails = 0;
      const updates = res.result || [];
      for (const u of updates) {
        offset = u.update_id + 1;
        try {
          if (u.message) touchUser(u.message.from);
          if (u.callback_query) touchUser(u.callback_query.from);
          if (u.message && u.message.successful_payment) await onPayment(u.message);
          else if (u.message) await onText(u.message);
          else if (u.callback_query) await onCallback(u.callback_query);
          else if (u.pre_checkout_query) await onPreCheckout(u.pre_checkout_query);
        } catch (e) {
          console.error("update:", e.message);
        }
      }
      if (!updates.length) await sleep(300);
    } catch (e) {
      fails++;
      if (fails === 1 || fails % 10 === 0) console.error("poll:", e.message);
      await sleep(Math.min(30000, 2000 * Math.min(fails, 15)));
    }
  }
}

async function getMe() {
  const res = await fetch(API + "/getMe");
  const data = await res.json();
  return data;
}

if (require.main === module) {
  if (!TOKEN) {
    console.error("Нет переменной TELEGRAM_BOT_TOKEN. Сохрани токен в секретах проекта.");
    process.exit(1);
  }
  // Любая случайная ошибка не должна молча останавливать бота.
  process.on("unhandledRejection", (err) => console.error("unhandled:", err && err.message));
  process.on("uncaughtException", (err) => console.error("uncaught:", err && err.message));

  const start = async () => {
    while (true) {
      try {
        const data = await getMe();
        if (data.ok) {
          console.log("Подключено к боту @" + data.result.username);
          return poll();
        }
        console.error("Токен не принят Telegram:", data.description || data);
      } catch (err) {
        console.error("Нет связи с Telegram:", err.message);
      }
      await sleep(5000);
    }
  };
  start();
}

module.exports = {
  BRANDS,
  compute,
  lifehacks,
  settingsCard,
  copyText,
  brandsKeyboard,
  modelsKeyboard,
  settingsKeyboard,
  adminKeyboard,
  adminMenuText,
  statsText,
  usersText,
  isAdmin
};
