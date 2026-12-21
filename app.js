/* ---------- базовые коэффициенты ---------- */
/* Ползунки чувствительности в Free Fire идут до 200. Свободный обзор — до 120. */
/* Значения собраны из гайдов на OB56 (декабрь 2026): обзор 170–195,
   каждый прицел на 10–20 ниже предыдущего, снайпер самый низкий. */
const BASE = {
  1: { general: 192, red: 184, x2: 170, x4: 152, sniper: 112, free: 120 },
  2: { general: 184, red: 176, x2: 162, x4: 146, sniper: 102, free: 116 },
  3: { general: 176, red: 168, x2: 154, x4: 140, sniper: 95, free: 112 }
};

const GRAPHICS = {
  1: "Графика «Плавно», тени выкл, FPS «Высокий». Экран 60 Гц держит ровный FPS. «Ускорение FPS» из OB56 не включай — телефон начнёт греться.",
  2: "Графика «Стандарт», тени выкл, FPS «Высокий». Холодный телефон — включи «Ускорение FPS» (90–120 FPS) из OB56.",
  3: "Графика «Ультра», тени вкл, FPS «Максимум» + «Ускорение FPS» из OB56. Флагман держит 120 FPS без просадок."
};

const TIER_NAME = { 1: "Бюджетный", 2: "Средний класс", 3: "Флагман" };

const app = document.getElementById("app");
const hint = document.getElementById("hint");
const starCount = document.getElementById("starCount");

const state = {
  view: "start",
  brandId: null,
  model: null,
  tab: "free",
  premium: localStorage.getItem("ff_premium") === "1",
  stars: Number(localStorage.getItem("ff_stars") || 30),
  last: JSON.parse(localStorage.getItem("ff_last") || "null"),
  calc: null,
  search: ""
};

/* ---------- расчёт настроек ---------- */
function clamp(v, a, b) { return Math.max(a, Math.min(b, Math.round(v))); }

function compute(m) {
  const b = BASE[m.tier];
  const adj = (m.hz >= 144 ? -8 : m.hz >= 120 ? -5 : 0) + (m.inch >= 6.7 ? -5 : m.inch <= 5.2 ? 5 : 0);
  const c = (v) => clamp(v + adj, 20, 200);
  return {
    general: c(b.general),
    red: c(b.red),
    x2: c(b.x2),
    x4: c(b.x4),
    sniper: c(b.sniper),
    free: clamp(b.free + adj, 20, 120),
    fire: clamp(44 + (m.inch <= 5.2 ? 4 : 0) - (m.inch >= 6.7 ? 2 : 0), 36, 52),
    fireOpacity: 55,
    hud: m.inch >= 6.7 ? 88 : 100,
    graphics: GRAPHICS[m.tier]
  };
}

const FREE_ROWS = [
  ["Обзор (общая)", "general", 200],
  ["Красная точка", "red", 200],
  ["Прицел 2x", "x2", 200],
  ["Прицел 4x", "x4", 200],
  ["Снайперский прицел", "sniper", 200],
  ["Свободный обзор (скользящий курсор)", "free", 120]
];

const PREMIUM_ROWS = [
  ["Прозрачность кнопки огня", "fireOpacity", 100],
  ["Размер HUD и кнопок", "hud", 120]
];

/* ---------- советы ---------- */
const BRAND_TIPS = {
  iphone: "Выключи «Адаптивную яркость» и низкий режим энергосбережения — iPhone не будет резать FPS.",
  samsung: "В Game Booster выбери «Максимальная производительность» и отключи автооптимизацию — меньше фризов.",
  poco: "Включи Turbo Game Mode в MIUI и закрепи память — POCO держит стабильные 90–120 FPS.",
  redmi: "Отключи «Экономию памяти» и анимации в настройках для разработчика — быстрее отклик.",
  xiaomi: "В Game Turbo поставь режим «Производительность» и заблокируй авто-яркость.",
  infinix: "Включи Game Mode и закрой фоновые приложения — это убирает просадки ниже 45 FPS.",
  tecno: "Включи Game Space и очисти память перед матчем — телефон не будет греться.",
  realme: "В Game Space включи Pro Gamer Mode и отключи уведомления в игре.",
  oppo: "Включи игровой режим и «God Mode» в Game Space — отклик станет быстрее.",
  vivo: "Включи Ultra Game Mode и отключи энергосбережение — звук и тач работают лучше.",
  iqoo: "Включи Monster Mode — телефон разгонится до максимума FPS.",
  oneplus: "Включи Pro Gaming Mode и экран 120 Гц — свайпы станут плавнее.",
  honor: "Включи «Режим игры» и отключи анимации интерфейса.",
  huawei: "Отключи «Режим энергосбережения» и включи «Игровой режим» в оптимизаторе.",
  motorola: "Выключи «Адаптивную батарею» — не будет резких падений FPS в бою.",
  google: "Отключи «Адаптивную батарею» и Adaptive Connectivity перед матчем.",
  gaming: "Включи X Mode / Game Space и обнови драйверы GPU — это твоё главное преимущество.",
  other: "Закрой фоновые приложения и отключи энергосбережение перед матчем."
};

function lifehacks(m, brand) {
  const list = [];
  list.push(BRAND_TIPS[brand] || BRAND_TIPS.other);
  if (m.tier === 1) list.push("Телефон бюджетный: графика «Плавно», тени выкл, FPS «Высокий». Картинка хуже, но стрельба точнее.");
  if (m.tier === 2) list.push("Средний класс: графика «Стандарт», тени выкл, FPS «Высокий». Так держится стабильный тайминг.");
  if (m.tier === 3) list.push("Флагман: графика «Ультра», FPS максимум. Сенсор ставь как в настройках ниже — он рассчитан на быстрый экран.");
  if (m.hz >= 120) list.push("Экран " + m.hz + " Гц: включи максимальную частоту в настройках экрана, иначе настройки будут казаться «вязкими».");
  if (m.hz === 60) list.push("Экран 60 Гц: не завышай чувствительность — спавны и повороты будут дёргаться.");
  if (m.inch <= 5.5) list.push("Маленький экран: включи 3 пальца и вынеси огонь в правый верх. Остальное место отдай под обзор.");
  if (m.inch >= 6.7) list.push("Большой экран: вынеси кнопку огня ближе к центру справа, чтобы большой палец доставал без наклона.");
  list.push("Проверь настройки в тренировке 5 минут: 10 выстрелов по дальней цели — если не попадаешь, сбавь прицел 4x на 3–5.");
  list.push("Не меняй все ползунки сразу. Меняй по одному за матч, иначе не поймёшь, что помогло.");
  return list;
}

/* ---------- текстовые блоки ---------- */
function bot(inner) {
  return '<div class="msg"><div class="bubble">' + inner + "</div></div>";
}
function me(inner) {
  return '<div class="msg user"><div class="bubble">' + inner + "</div></div>";
}

function fullName(brand, modelName) {
  return modelName.toLowerCase().startsWith(brand.name.toLowerCase())
    ? modelName
    : brand.name + " " + modelName;
}

function specChips(m) {
  const acc = m.hz >= 120;
  return '<div class="specs">' +
    '<span class="chip">' + m.inch + "″</span>" +
    '<span class="chip">' + m.hz + " Гц" + (acc ? " ⚡" : "") + "</span>" +
    '<span class="chip">' + TIER_NAME[m.tier] + "</span>" +
    "</div>";
}

function sliderRow(label, key, val, max) {
  return '<div class="row">' +
    '<div class="rowTop"><span>' + label + '</span><b data-val="' + key + '">' + val + "</b></div>" +
    '<input type="range" min="0" max="' + (max || 200) + '" value="' + val + '" data-key="' + key + '" data-max="' + (max || 200) + '">' +
    "</div>";
}

/* ---------- экраны ---------- */
function renderStart() {
  const lastBtn = state.last
    ? '<button class="btn small" data-act="last">↩ ' + state.last.brandName + " " + state.last.name + "</button>"
    : "";
  return (
    me("Настройки под мой телефон") +
    bot(
      "<p>Привет 👋 Я бот настроек <b>Free Fire</b>.</p>" +
      "<p>Работаю почти со всеми моделями: iPhone 5 → 18 Pro Max, POCO, Samsung, Redmi, Infinix, Tecno, realme, vivo и другие.</p>" +
      '<button class="btn primary" data-act="brands">📱 Выбрать устройство</button>' +
      (lastBtn ? '<div class="back-row">' + lastBtn + "</div>" : "") +
      '<p class="small" style="margin-top:12px">Есть два вида настроек: обычные — бесплатно, и премиум — за 30 ⭐: больше ползунков, графика и лайфхаки.</p>' +
      '<button class="btn" data-act="premium-tab" style="margin-top:8px">⭐ Посмотреть премиум</button>'
    )
  );
}

function renderBrands() {
  const grid = BRANDS.map(
    (b) => '<button class="btn small" data-act="brand" data-id="' + b.id + '">' + b.name + "</button>"
  ).join("");
  return (
    me("Выбрать устройство") +
    bot(
      "<p>Выбери марку телефона. Потом выбери модель.</p>" +
      '<input class="search" id="search" placeholder="Или найди модель: A56, 13 Pro Max, Poco X6…" value="' + state.search + '">' +
      '<div class="brand-grid">' + grid + "</div>" +
      '<div id="searchResults"></div>' +
      '<div class="back-row"><button class="btn ghost small" data-act="back-start">← Назад</button></div>'
    )
  );
}

function modelRow(b, idx, m) {
  return '<button class="model-row" data-act="model" data-b="' + b.id + '" data-i="' + idx + '">' +
    "<span>" + fullName(b, m[0]) + "</span>" +
    '<span class="spec">' + m[2] + "″ · " + m[3] + " Гц</span></button>";
}

function renderModels() {
  const b = BRANDS.find((x) => x.id === state.brandId);
  const rows = b.models.map((m, i) => modelRow(b, i, m)).join("");
  return (
    me(b.name) +
    bot(
      "<p><b>" + b.name + "</b> — " + b.models.length + " моделей. Выбери свою:</p>" +
      '<div class="model-list">' + rows + "</div>" +
      '<div class="back-row"><button class="btn ghost small" data-act="brands">← Другие марки</button></div>'
    )
  );
}

function renderSettings() {
  const m = state.model;
  const brand = BRANDS.find((x) => x.id === state.brandId);
  state.calc = state.calc || compute(m);
  const c = state.calc;
  const tabs =
    '<div class="tabs">' +
    '<button class="tab ' + (state.tab === "free" ? "active" : "") + '" data-act="tab" data-tab="free">Обычные · free</button>' +
    '<button class="tab ' + (state.tab === "premium" ? "active" : "") + '" data-act="tab" data-tab="premium">Премиум ⭐</button>' +
    "</div>";

  let body = "";
  if (state.tab === "free") {
    body =
      '<div class="section-title">Чувствительность</div>' +
      FREE_ROWS.map(([l, k, max]) => sliderRow(l, k, c[k], max)).join("") +
      '<p class="small">Ползунки в игре до 200, свободный обзор — до 120.</p>' +
      '<div class="section-title">Кнопка огня</div>' +
      sliderRow("Размер кнопки огня", "fire", c.fire, 100) +
      '<p class="small">Место: справа, чуть выше центра · палец не должен уходить с экрана.</p>' +
      '<div class="section-title">Короткий лайфхак</div>' +
      '<div class="tips"><div class="tip">' + (BRAND_TIPS[brand.id] || BRAND_TIPS.other) + "</div></div>" +
      '<div class="back-row"><button class="btn primary" data-act="copy">📋 Скопировать настройки</button></div>' +
      '<div class="copy-status" id="copyStatus"></div>';
  } else if (!state.premium) {
    body =
      '<div class="lock">' +
      '<div class="big">⭐</div>' +
      "<h3>Премиум-настройки</h3>" +
      "<p>Открой за 30 звёзд и получи больше вещей:</p>" +
      '<ul class="perk">' +
      "<li>Все ползунки: свободный обзор и HUD</li>" +
      "<li>Позиция и прозрачность кнопки огня</li>" +
      "<li>Графика и FPS под твой экран</li>" +
      "<li>7–9 лайфхаков под твою марку</li>" +
      "<li>Готовый текст для копирования</li>" +
      "</ul>" +
      '<button class="btn primary" data-act="unlock">Открыть за 30 ⭐</button>' +
      '<p class="small" style="margin-top:10px">Звёзды списываются один раз — премиум остаётся навсегда.</p>' +
      "</div>";
  } else {
    body =
      '<div class="section-title">Точные настройки</div>' +
      FREE_ROWS.map(([l, k, max]) => sliderRow(l, k, c[k], max)).join("") +
      '<div class="section-title">Только в премиуме</div>' +
      PREMIUM_ROWS.map(([l, k, max]) => sliderRow(l, k, c[k], max)).join("") +
      '<p class="small">' + c.graphics + "</p>" +
      '<div class="section-title">Кнопка огня</div>' +
      sliderRow("Размер кнопки огня", "fire", c.fire, 100) +
      '<p class="small">Схема: 4 пальца · огонь справа сверху, прыжок слева.</p>' +
      '<div class="section-title">Лайфхаки</div>' +
      '<div class="tips">' + lifehacks(m, brand.id).map((t) => '<div class="tip">' + t + "</div>").join("") + "</div>" +
      '<div class="back-row"><button class="btn primary" data-act="copy">📋 Скопировать всё</button></div>' +
      '<div class="copy-status" id="copyStatus"></div>';
  }

  return (
    me(fullName(brand, m.name)) +
    bot(
      '<div class="device"><div class="name">' + fullName(brand, m.name) + "</div>" + specChips(m) + "</div>" +
      tabs + body +
      '<div class="back-row"><button class="btn ghost small" data-act="models">← Другая модель</button></div>'
    )
  );
}

/* ---------- рендер ---------- */
function render() {
  if (state.view === "start") app.innerHTML = renderStart();
  if (state.view === "brands") app.innerHTML = renderBrands();
  if (state.view === "models") app.innerHTML = renderModels();
  if (state.view === "settings") app.innerHTML = renderSettings();

  hint.textContent =
    state.view === "settings"
      ? "Ползунки можно двигать — подстрой под себя"
      : "Выбери устройство — бот пришлёт настройки";

  starCount.textContent = state.stars;
  app.scrollTop = app.scrollHeight;

  const s = document.getElementById("search");
  if (s) {
    s.addEventListener("input", onSearch);
    if (state.search) onSearch({ target: s });
  }
}

function onSearch(e) {
  state.search = e.target.value.trim();
  const box = document.getElementById("searchResults");
  if (!box) return;
  if (state.search.length < 2) { box.innerHTML = ""; return; }
  const q = state.search.toLowerCase();
  const hits = [];
  BRANDS.forEach((b) => b.models.forEach((m, i) => {
    if (fullName(b, m[0]).toLowerCase().includes(q)) hits.push({ b, i, m });
  }));
  box.innerHTML = hits.length
    ? '<div class="section-title">Найдено: ' + hits.length + '</div><div class="model-list">' +
      hits.slice(0, 60).map((h) => modelRow(h.b, h.i, h.m)).join("") + "</div>"
    : '<p class="small" style="margin-top:10px">Ничего не нашёл. Выбери марку выше.</p>';
}

/* ---------- действия ---------- */
function openModel(brandId, index) {
  const brand = BRANDS.find((x) => x.id === brandId);
  const raw = brand.models[index];
  state.brandId = brandId;
  state.model = { name: raw[0], tier: raw[1], inch: raw[2], hz: raw[3] };
  state.calc = compute(state.model);
  state.tab = "free";
  state.view = "settings";
  state.search = "";
  localStorage.setItem("ff_last", JSON.stringify({ brandId: brandId, brandName: brand.name, name: raw[0] }));
  render();
}

function copySettings() {
  const m = state.model;
  const brand = BRANDS.find((x) => x.id === state.brandId);
  const c = state.calc;
  const lines = [
    "Free Fire — настройки",
    fullName(brand, m.name) + " (" + m.inch + "″, " + m.hz + " Гц)",
    "",
    "Обзор: " + c.general,
    "Красная точка: " + c.red,
    "2x: " + c.x2,
    "4x: " + c.x4,
    "Снайпер: " + c.sniper,
    "Свободный обзор: " + c.free,
    "Кнопка огня (размер): " + c.fire
  ];
  if (state.premium) {
    lines.push("Прозрачность огня: " + c.fireOpacity, "Размер HUD: " + c.hud);
  }
  const text = lines.join("\n");
  const status = document.getElementById("copyStatus");
  const done = () => { if (status) status.textContent = "Скопировано ✓"; };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, done) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); done(); } catch (e) {}
  document.body.removeChild(ta);
}

function unlockPremium() {
  state.premium = true;
  state.stars = 0;
  state.tab = "premium";
  localStorage.setItem("ff_premium", "1");
  localStorage.setItem("ff_stars", "0");
  render();
}

app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;

  if (act === "brands") { state.view = "brands"; state.search = ""; render(); }
  else if (act === "back-start") { state.view = "start"; state.search = ""; render(); }
  else if (act === "brand") { state.brandId = el.dataset.id; state.view = "models"; render(); }
  else if (act === "model") { openModel(el.dataset.b, Number(el.dataset.i)); }
  else if (act === "models") { state.view = "models"; render(); }
  else if (act === "last" && state.last) { openModel(state.last.brandId, BRANDS.find((b) => b.id === state.last.brandId).models.findIndex((m) => m[0] === state.last.name)); }
  else if (act === "tab") { state.tab = el.dataset.tab; render(); }
  else if (act === "premium-tab") { state.tab = "premium"; if (state.model) state.view = "settings"; render(); }
  else if (act === "unlock") { unlockPremium(); }
  else if (act === "copy") { copySettings(); }
});

app.addEventListener("input", (e) => {
  const r = e.target;
  if (r.type !== "range" || !state.calc) return;
  const key = r.dataset.key;
  const max = Number(r.dataset.max || 200);
  state.calc[key] = clamp(Number(r.value), 0, max);
  const out = app.querySelector('[data-val="' + key + '"]');
  if (out) out.textContent = r.value;
});

render();
