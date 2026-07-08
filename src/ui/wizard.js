import { getFuelDefaults, buildCarbuUrl, calcFuelCost } from '../core/fuel.js';
import { loadState, updateSettings } from '../core/storage.js';

const OPTIMIZE_HINTS = {
  price: 'We kiezen eenvoudige, goedkope maaltijden binnen je budget incl. rit.',
  speed: 'We kiezen snelle maaltijden die binnen je budget incl. rit passen.',
  taste: 'We kiezen gevarieerde, smakelijke maaltijden binnen je budget incl. rit.',
};

const PER_MEAL_RANGE = {
  price: [2.8, 4.5],
  speed: [3.2, 5.5],
  taste: [4.0, 7.0],
};

export function readSettingsFromForm() {
  const state = loadState();
  const s = { ...state.settings };

  s.adults = parseInt(document.getElementById('n-adults')?.textContent, 10) || 2;
  s.baby = parseInt(document.getElementById('n-baby')?.textContent, 10) || 0;
  s.peuter = parseInt(document.getElementById('n-peuter')?.textContent, 10) || 0;
  s.kleuter = parseInt(document.getElementById('n-kleuter')?.textContent, 10) || 0;
  s.kind = parseInt(document.getElementById('n-kind')?.textContent, 10) || 0;

  s.meals = [];
  document.querySelectorAll('.pill[data-g="meals"].on').forEach((p) => s.meals.push(p.dataset.v));
  if (!s.meals.length) s.meals = ['avondmaal'];

  s.prefs = [];
  document.querySelectorAll('.pill[data-g="prefs"].on').forEach((p) => s.prefs.push(p.dataset.v));
  if (!s.prefs.length) s.prefs = ['gevarieerd'];

  s.budget = +(document.getElementById('inp-budget')?.value) || 100;

  const optimizePill = document.querySelector('.pill[data-g="optimize"].on');
  s.optimize = optimizePill?.dataset.v || s.optimize || 'price';

  s.city = document.getElementById('inp-city')?.value?.trim() || 'Kallo';
  s.postcode = document.getElementById('inp-postcode')?.value?.trim() || '9120';
  s.dist = +(document.getElementById('inp-dist')?.value) || 16;

  const fuelPill = document.querySelector('.pill[data-g="fuel"].on');
  s.fuel = fuelPill?.dataset.v || s.fuel || 'benzine';

  s.fuelPricePerLiter = +(document.getElementById('inp-fuel-price')?.value) || getFuelDefaults(s.fuel).price;
  s.fuelConsumption = +(document.getElementById('inp-fuel-cons')?.value) || getFuelDefaults(s.fuel).consumption;
  s.collectGo = document.getElementById('tog-cg')?.classList.contains('on') || false;

  return s;
}

export function saveFormToSettings() {
  const s = readSettingsFromForm();
  updateSettings(s);
  return s;
}

export function restoreFormFromSettings() {
  const { settings: s } = loadState();

  const setNum = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };
  setNum('n-adults', s.adults);
  setNum('n-baby', s.baby);
  setNum('n-peuter', s.peuter);
  setNum('n-kleuter', s.kleuter);
  setNum('n-kind', s.kind);

  document.querySelectorAll('.pill[data-g="meals"]').forEach((p) => {
    p.classList.toggle('on', s.meals.includes(p.dataset.v));
  });
  document.querySelectorAll('.pill[data-g="prefs"]').forEach((p) => {
    p.classList.toggle('on', s.prefs.includes(p.dataset.v));
  });
  document.querySelectorAll('.pill[data-g="fuel"]').forEach((p) => {
    p.classList.toggle('on', p.dataset.v === s.fuel);
  });
  document.querySelectorAll('.pill[data-g="optimize"]').forEach((p) => {
    p.classList.toggle('on', p.dataset.v === (s.optimize || 'price'));
  });

  const budget = document.getElementById('inp-budget');
  if (budget) budget.value = s.budget;
  const city = document.getElementById('inp-city');
  if (city) city.value = s.city;
  const pc = document.getElementById('inp-postcode');
  if (pc) pc.value = s.postcode;
  const dist = document.getElementById('inp-dist');
  if (dist) dist.value = s.dist;

  updateFuelFields(s.fuel, s);
  updateBudgetTip(s);
  updateOptimizeHint(s.optimize || 'price');
  updateCarbuLink(s);

  const cg = document.getElementById('tog-cg');
  if (cg) cg.classList.toggle('on', s.collectGo);
}

export function updateOptimizeHint(optimize) {
  const hint = document.getElementById('budget-hint');
  if (hint) hint.textContent = OPTIMIZE_HINTS[optimize] || OPTIMIZE_HINTS.price;
}

export function updateBudgetTip(settings) {
  const eq =
    settings.adults +
    settings.baby * 0.2 +
    settings.peuter * 0.4 +
    settings.kleuter * 0.6 +
    settings.kind * 0.8;
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const mealsPerWeek = mealTypes.length * 7;
  const optimize = settings.optimize || 'price';
  const [low, high] = PER_MEAL_RANGE[optimize] || PER_MEAL_RANGE.price;
  const fuel = calcFuelCost(
    settings.dist || 16,
    settings.fuel || 'benzine',
    settings.fuelPricePerLiter ?? getFuelDefaults(settings.fuel).price,
    settings.fuelConsumption ?? getFuelDefaults(settings.fuel).consumption,
  );
  const groceryLow = Math.round((eq * mealsPerWeek * low) / 2);
  const groceryHigh = Math.round((eq * mealsPerWeek * high) / 2);
  const totalLow = Math.round(groceryLow + fuel);
  const totalHigh = Math.round(groceryHigh + fuel);

  const tip = document.getElementById('budget-tip');
  if (tip) {
    let text =
      `Tip: voor jouw gezin is €${totalLow}–€${totalHigh}/week realistisch (incl. ~€${fuel.toFixed(2)} rit).`;
    const prefs = settings.prefs || [];
    const wantsMeat = prefs.includes('vlees') || prefs.includes('vis');
    const groceryBudget = Math.max(0, (settings.budget || 100) - fuel);
    if (wantsMeat && mealTypes.length >= 3 && groceryBudget < 95) {
      text +=
        ' Met dit budget en drie maaltijden per dag zijn er weinig vlees- of visgerechten mogelijk — overweeg een hoger budget of minder maaltijden.';
    }
    tip.textContent = text;
  }
}

export function updateFuelFields(fuelType, settings) {
  const defs = getFuelDefaults(fuelType);
  const priceEl = document.getElementById('inp-fuel-price');
  const consEl = document.getElementById('inp-fuel-cons');
  const unitEl = document.getElementById('fuel-price-unit');
  const consUnit = document.getElementById('fuel-cons-unit');

  if (priceEl && !priceEl.dataset.touched) {
    priceEl.value = settings?.fuelPricePerLiter ?? defs.price;
  }
  if (consEl && !consEl.dataset.touched) {
    consEl.value = settings?.fuelConsumption ?? defs.consumption;
  }
  if (unitEl) unitEl.textContent = defs.unit;
  if (consUnit) {
    consUnit.textContent = fuelType === 'elektrisch' ? 'kWh/100km' : 'L/100km';
  }
}

export function updateCarbuLink(settings) {
  const link = document.getElementById('carbu-link');
  if (link) {
    link.href = buildCarbuUrl(settings.city, settings.postcode, settings.fuel);
  }
}

export function bindWizardControls(handlers) {
  document.querySelectorAll('.step-minus').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.key;
      handlers.adj(key, -1);
    });
  });
  document.querySelectorAll('.step-plus').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.key;
      handlers.adj(key, 1);
    });
  });

  document.querySelectorAll('.pill[data-g="meals"], .pill[data-g="prefs"]').forEach((pill) => {
    pill.addEventListener('click', () => handlers.togglePill(pill));
  });

  document.querySelectorAll('.pill[data-g="fuel"]').forEach((pill) => {
    pill.addEventListener('click', () => handlers.setFuel(pill));
  });

  document.querySelectorAll('.pill[data-g="optimize"]').forEach((pill) => {
    pill.addEventListener('click', () => handlers.setOptimize(pill));
  });

  document.getElementById('tog-cg')?.addEventListener('click', function () {
    this.classList.toggle('on');
  });

  document.getElementById('inp-budget')?.addEventListener('change', () => {
    handlers.updateBudgetTip();
  });

  ['inp-city', 'inp-postcode'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => handlers.updateCarbuLink());
  });

  document.getElementById('inp-fuel-price')?.addEventListener('input', function () {
    this.dataset.touched = '1';
  });
  document.getElementById('inp-fuel-cons')?.addEventListener('input', function () {
    this.dataset.touched = '1';
  });
}
