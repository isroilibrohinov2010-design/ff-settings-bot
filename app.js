/* ---------- базовые коэффициенты ---------- */
/* Ползунки чувствительности в Free Fire идут до 200. Свободный обзор — до 120. */
const BASE = {
  1: { general: 118, red: 110, x2: 100, x4: 92, sniper: 74, free: 104 },
  2: { general: 110, red: 102, x2: 94, x4: 86, sniper: 68, free: 96 },
  3: { general: 102, red: 94, x2: 86, x4: 78, sniper: 60, free: 88 }
};

const GRAPHICS = {
  1: "Графика «Плавно», тени выкл, FPS «Высокий». Так экран 60 Гц держит ровный FPS.",
  2: "Графика «Стандарт», тени выкл, FPS «Высокий». Картинка чистая, просадок нет.",
  3: "Графика «Ультра», тени вкл, FPS «Максимум». Флагман тянет без просадок."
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
    fire: clamp(62 + (m.inch <= 5.2 ? 6 : 0) - (m.inch >= 6.7 ? 4 : 0), 38, 90),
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
