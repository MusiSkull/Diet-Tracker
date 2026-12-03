// ---------- Calculation ----------
const ACTIVITY = 1.4; // light activity multiplier (fixed to keep the form simple)

// The different categories I wanted for people wanting to get lean, keep an average healthy build, or bulk up on muscle
const GOALS = {
  lean:    { calMult: 0.85, proteinPerKg: 2.0, fatPct: 0.25 },
  average: { calMult: 1.00, proteinPerKg: 1.6, fatPct: 0.30 },
  bulk:    { calMult: 1.15, proteinPerKg: 1.8, fatPct: 0.25 }
};

function computeLimits(gender, kg, cm, age, goal) {
  //BMR = 10*kg + 6.25*cm - 5*age + (5 for male, -161 for female) 
  const bmr = 10 * kg + 6.25 * cm - 5 * age + (gender === "male" ? 5 : -161);
  const tdee = bmr * ACTIVITY;
  const g = GOALS[goal];
  const idealCal = tdee * g.calMult;
  return {
    calories: { ideal: idealCal, max: idealCal * 1.10 },               // max = 10% above target
    protein:  { ideal: kg * g.proteinPerKg, max: kg * g.proteinPerKg * 1.25 },
    fat:      { ideal: idealCal * g.fatPct / 9, max: idealCal * 0.35 / 9 }, // 9 kcal per gram, max 35% of calories
    sugar:    { ideal: idealCal * 0.05 / 4, max: idealCal * 0.10 / 4 }     // 4 kcal per gram, 5% ideal, 10% max
  };
}

// ---------- State ----------
let limits = null;
let foods = [];
const $ = id => document.getElementById(id);
const CATS = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein",  label: "Protein",  unit: "g" },
  { key: "fat",      label: "Fat",      unit: "g" },
  { key: "sugar",    label: "Sugar",    unit: "g" }
];

function save() {
  try { localStorage.setItem("dietTracker", JSON.stringify({ foods, limits, form: formValues() })); } catch (e) {}
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem("dietTracker"));
    if (!d) return;
    foods = d.foods || []; limits = d.limits || null;
    if (d.form) for (const k in d.form) if ($(k)) $(k).value = d.form[k];
    updateUnitLabels();
  } catch (e) {}
}
function formValues() {
  const o = {};
  ["gender", "units", "weight", "height", "age", "goal"].forEach(k => o[k] = $(k).value);
  return o;
}

// ---------- UI ----------
function updateUnitLabels() {
  const imp = $("units").value === "imperial";
  $("weightLabel").textContent = imp ? "Weight (lb)" : "Weight (kg)";
  $("heightLabel").textContent = imp ? "Height (in)" : "Height (cm)";
}

function calculate() {
  let w = parseFloat($("weight").value), h = parseFloat($("height").value);
  const age = parseFloat($("age").value) || 30;
  if (!(w > 0) || !(h > 0)) { $("error").textContent = "Enter a weight and height greater than 0."; return; }
  $("error").textContent = "";
  if ($("units").value === "imperial") { w *= 0.45359237; h *= 2.54; }
  limits = computeLimits($("gender").value, w, h, age, $("goal").value);
  save(); render();
}

function totals() {
  const t = { calories: 0, protein: 0, fat: 0, sugar: 0 };
  foods.forEach(f => CATS.forEach(c => t[c.key] += f[c.key]));
  return t;
}

function render() {
  const t = totals();
  const m = $("meters");
  if (!limits) {
    m.innerHTML = '<p class="empty">Calculate your limits above to see your progress bars.</p>';
  } else {
    m.innerHTML = CATS.map(c => {
      const L = limits[c.key], v = t[c.key];
      const pct = Math.min(v / L.max, 1) * 100;
      const tick = (L.ideal / L.max) * 100;
      const color = v > L.max ? "var(--bad)" : v > L.ideal ? "var(--warn)" : "var(--ok)";
      const toIdeal = L.ideal - v, toMax = L.max - v;
      const status = v > L.max
        ? `Over your max by ${Math.round(v - L.max)} ${c.unit}`
        : `${Math.max(0, Math.round(toIdeal))} ${c.unit} left to ideal, ${Math.round(toMax)} ${c.unit} left to max`;
      return `<div class="meter">
        <div class="meter-head"><span>${c.label}</span><span>${Math.round(v)} / ${Math.round(L.ideal)} ${c.unit} ideal</span></div>
        <div class="bar"><div class="fill" style="width:${pct}%;background:${color}"></div><div class="tick" style="left:${tick}%"></div></div>
        <div class="note">${status} (max ${Math.round(L.max)} ${c.unit})</div>
      </div>`;
    }).join("");
  }

  $("log").innerHTML = foods.length
    ? `<table><tr><th>Food</th><th>Cal</th><th>Protein</th><th>Fat</th><th>Sugar</th><th></th></tr>` +
      foods.map((f, i) => `<tr><td>${escapeHtml(f.name)}</td><td>${f.calories}</td><td>${f.protein}g</td><td>${f.fat}g</td><td>${f.sugar}g</td>
        <td><button class="link" data-i="${i}" aria-label="Remove ${escapeHtml(f.name)}">Remove</button></td></tr>`).join("") + `</table>`
    : '<p class="empty">No foods yet. Add your first food above.</p>';
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function addFood() {
  const name = $("fName").value.trim() || "Food";
  const vals = ["fCal", "fPro", "fFat", "fSug"].map(id => parseFloat($(id).value) || 0);
  if (vals.some(v => v < 0)) { $("foodError").textContent = "Values can't be negative."; return; }
  if (vals.every(v => v === 0)) { $("foodError").textContent = "Enter at least one nutrition value."; return; }
  $("foodError").textContent = "";
  foods.push({ name, calories: vals[0], protein: vals[1], fat: vals[2], sugar: vals[3] });
  ["fName", "fCal", "fPro", "fFat", "fSug"].forEach(id => $(id).value = "");
  save(); render();
}

// ---------- Events ----------
$("calcBtn").addEventListener("click", calculate);
$("addBtn").addEventListener("click", addFood);
$("units").addEventListener("change", updateUnitLabels);
$("goal").addEventListener("change", () => { if ($("weight").value && $("height").value) calculate(); });
$("log").addEventListener("click", e => {
  const i = e.target.dataset.i;
  if (i !== undefined) { foods.splice(+i, 1); save(); render(); }
});
$("clearBtn").addEventListener("click", () => { foods = []; save(); render(); });

load(); updateUnitLabels(); render();
