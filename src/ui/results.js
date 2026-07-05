import { DAYS } from '../core/planner.js';
import { shoppingTotal } from '../core/products.js';
import { openRecipeModal } from './recipeModal.js';

let currentDay = 'Maandag';
let onPantryToggle = null;

function f2(n) {
  return (+n || 0).toFixed(2);
}

export function setPantryToggleHandler(fn) {
  onPantryToggle = fn;
}

export function renderResults(plan, settings) {
  const container = document.getElementById('res-content');
  if (!plan || !container) return;

  const saved = Math.max(0, settings.budget - plan.shopTotal);
  const maxSt = Math.max(...plan.stores.map((s) => s.total), 1);
  const best = plan.stores[0];

  let h = '';

  h += `<div class="disclaimer">ℹ️ Geschatte boodschappen- en brandstofprijzen. Geen live supermarktdata. Winkelranking is indicatief.</div>`;

  h += `<button type="button" id="btn-shuffle" class="shuffle-btn">🔀 Ander menu — zelfde voorkeuren</button>`;

  h += `<div class="sum-card"><div class="sum-grid">` +
    `<div class="sum-item"><div class="sum-val">€${f2(plan.shopTotal)}</div><div class="sum-lbl">Boodschappen</div></div>` +
    `<div class="sum-item"><div class="sum-val">€${f2(saved)}</div><div class="sum-lbl">Budget over</div></div>` +
    `<div class="sum-item"><div class="sum-val">${plan.totalPersons}</div><div class="sum-lbl">Personen</div></div>` +
    `</div><div class="sum-best">` +
    `<span class="sum-best-l">Goedkoopst incl. rit (${settings.dist}km ${settings.fuel})</span>` +
    `<span class="sum-best-v">${best ? best.name + ' — €' + f2(best.total) : ''}</span>` +
    `</div></div>`;

  h += `<div class="sec-hdr">Maaltijden</div><div class="day-row">`;
  DAYS.forEach((d) => {
    h += `<button type="button" class="day-chip${d === currentDay ? ' on' : ''}" data-day="${d}">${d}</button>`;
  });
  h += `</div><div id="meal-container">${renderMeals(plan, currentDay)}</div>`;

  h += `<div class="sec-hdr">Winkelvergelijking incl. rijkosten</div><div class="store-card">`;
  plan.stores.forEach((s, i) => {
    const pct = Math.round((s.total / maxSt) * 100);
    const diff = (s.total - best.total).toFixed(2);
    let lbl, lbg, lco;
    if (i === 0) {
      lbl = '✓ Best';
      lbg = '#D1FAE5';
      lco = '#065F46';
    } else if (+diff < 5) {
      lbl = `+€${diff}`;
      lbg = '#FEF3C7';
      lco = '#92400E';
    } else {
      lbl = `+€${diff}`;
      lbg = '#FEE2E2';
      lco = '#991B1B';
    }
    h += `<div class="store-row${i === 0 ? ' best' : ''}">` +
      `<div class="store-dot" style="background:${s.color}">${s.name.slice(0, 2).toUpperCase()}</div>` +
      `<div class="store-info"><div class="store-name">${s.name}</div>` +
      `<div class="store-detail">⛽ +€${f2(s.fuel)} brandstof · ${settings.dist}km</div>` +
      `<div class="store-bar-bg"><div class="store-bar" style="width:${pct}%;background:${s.color}"></div></div></div>` +
      `<div class="store-nums"><div class="store-total" style="color:${i === 0 ? '#2D6B3E' : '#1C1810'}">€${f2(s.total)}</div>` +
      `<div class="store-fuel">inkl. rit</div></div>` +
      `<span class="store-badge" style="background:${lbg};color:${lco}">${lbl}</span></div>`;
  });
  h += `</div>`;

  h += `<div class="sec-hdr">Boodschappenlijst</div>`;
  h += `<div class="shop-card"><div class="shop-head">` +
    `<div class="shop-head-title">Alle ingrediënten</div>` +
    `<button type="button" class="copy-btn" id="btn-copy">📋 Kopieer</button></div>`;

  const checked = new Set(plan.pantryChecked || []);
  for (const [cat, items] of Object.entries(plan.shoppingList || {})) {
    if (!items.length) continue;
    h += `<div class="shop-cat">${cat}</div>`;
    for (const item of items) {
      const isChecked = checked.has(item.productId);
      h += `<label class="shop-item${isChecked ? ' checked' : ''}">` +
        `<input type="checkbox" class="pantry-cb" data-id="${item.productId}"${isChecked ? ' checked' : ''}>` +
        `<span class="shop-item-name">${item.name}</span>` +
        `<span class="shop-item-qty">${item.qty}</span>` +
        `<span class="shop-item-price">€${f2(item.price)}</span></label>`;
    }
  }
  h += `<div class="shop-total-row">Te kopen: <strong>€${f2(plan.shopTotal)}</strong></div></div>`;

  h += `<div class="sec-hdr">Spaartips</div><div class="tips-grid">`;
  plan.tips.forEach((t) => {
    h += `<div class="tip-card"><div class="tip-icon">${t.icon}</div>` +
      `<div class="tip-title">${t.title}</div><div class="tip-text">${t.text}</div></div>`;
  });
  h += `</div>`;

  container.innerHTML = h;

  container.querySelectorAll('.day-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentDay = btn.dataset.day;
      container.querySelectorAll('.day-chip').forEach((c) => c.classList.remove('on'));
      btn.classList.add('on');
      document.getElementById('meal-container').innerHTML = renderMeals(plan, currentDay);
      bindMealCards(plan);
    });
  });

  container.querySelectorAll('.pantry-cb').forEach((cb) => {
    cb.addEventListener('change', () => {
      if (onPantryToggle) onPantryToggle(cb.dataset.id);
    });
  });

  bindMealCards(plan);
}

function bindMealCards(plan) {
  document.querySelectorAll('.meal-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.recipe-btn')) return;
      const idx = +card.dataset.idx;
      const meal = plan.meals[idx];
      if (meal) openRecipeModal(meal, plan.totalPersons);
    });
  });
  document.querySelectorAll('.recipe-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = +btn.closest('.meal-card').dataset.idx;
      const meal = plan.meals[idx];
      if (meal) openRecipeModal(meal, plan.totalPersons);
    });
  });
}

function renderMeals(plan, day) {
  const dm = plan.meals.filter((m) => m.day === day);
  if (!dm.length) return '<p style="color:#8A7D6E;padding:10px 0">Geen maaltijden.</p>';

  return dm
    .map((meal) => {
      const globalIdx = plan.meals.indexOf(meal);
      let ings = '';
      meal.ingredients.forEach((ing, i) => {
        const last = i === meal.ingredients.length - 1;
        ings += `<div class="ing-row" style="${last ? 'border-bottom:none' : ''}">` +
          `<span class="ing-name">${ing.name}</span><span class="ing-qty">${ing.qty}</span>` +
          `<span class="ing-price">€${f2(ing.price)}</span></div>`;
      });
      let tags = `<span class="tag">⏱ ${meal.time}</span><span class="tag">🔥 ${meal.kcal} kcal</span>`;
      if (meal.kid) tags += '<span class="tag kid">👦 Kind</span>';
      meal.tags.slice(0, 2).forEach((t) => {
        tags += `<span class="tag">${t}</span>`;
      });

      return `<div class="meal-card" data-idx="${globalIdx}">` +
        `<div class="meal-head"><div><div class="meal-type">${meal.type}</div>` +
        `<div class="meal-name">${meal.name}</div><div class="meal-tags">${tags}</div></div>` +
        `<div class="meal-price">€${f2(meal.totalPrice)}</div></div>` +
        `<div class="meal-body">${ings}` +
        `<button type="button" class="recipe-btn">📖 Recept bekijken →</button></div></div>`;
    })
    .join('');
}

export function refreshShopTotal(plan) {
  plan.shopTotal = shoppingTotal(plan.shoppingList, plan.pantryChecked);
  const row = document.querySelector('.shop-total-row strong');
  if (row) row.textContent = `€${f2(plan.shopTotal)}`;
  const sumVal = document.querySelector('.sum-grid .sum-item:first-child .sum-val');
  if (sumVal) sumVal.textContent = `€${f2(plan.shopTotal)}`;
  const saved = document.querySelector('.sum-grid .sum-item:nth-child(2) .sum-val');
  if (saved) {
    const settingsBudget = parseFloat(document.getElementById('inp-budget')?.value) || 100;
    saved.textContent = `€${f2(Math.max(0, settingsBudget - plan.shopTotal))}`;
  }
}

export function resetCurrentDay() {
  currentDay = 'Maandag';
}
