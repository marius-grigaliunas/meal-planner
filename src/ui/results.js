import { DAYS } from '../core/planner.js';
import { shoppingTotal } from '../core/products.js';
import { getBudgetCap } from '../core/budget.js';
import { openRecipeModal } from './recipeModal.js';
import { countUnlockedSlots } from '../core/slots.js';

let currentDay = 'Maandag';
let onPantryToggle = null;
let onPlanEdit = null;
let mealActionsBound = false;

const MEAL_DISPLAY_ORDER = ['Ontbijt', 'Lunch', 'Avondmaal'];

const PORTION_OPTIONS = [3, 4, 6];

function f2(n) {
  return (+n || 0).toFixed(2);
}

function budgetDelta(budget, totalSpend) {
  const delta = (+budget || 0) - (+totalSpend || 0);
  if (delta >= 0) {
    return {
      text: `€${f2(delta)}`,
      cls: 'sum-val-under',
      label: 'Budget over',
    };
  }
  return {
    text: `-€${f2(Math.abs(delta))}`,
    cls: 'sum-val-over',
    label: 'Budget tekort',
  };
}

export function setPantryToggleHandler(fn) {
  onPantryToggle = fn;
}

export function setPlanEditHandler(fn) {
  onPlanEdit = fn;
  bindMealActionDelegation();
}

function bindMealActionDelegation() {
  if (mealActionsBound || !onPlanEdit) return;
  const container = document.getElementById('res-content');
  if (!container) return;

  container.addEventListener('click', (e) => {
    const lockBtn = e.target.closest('.meal-lock-btn');
    if (lockBtn) {
      e.stopPropagation();
      e.preventDefault();
      onPlanEdit({ action: 'toggleLock', slotKey: lockBtn.dataset.slot });
      return;
    }

    const replaceBtn = e.target.closest('.meal-replace-btn');
    if (replaceBtn) {
      e.stopPropagation();
      e.preventDefault();
      onPlanEdit({ action: 'replace', slotKey: replaceBtn.dataset.slot });
      return;
    }

    const deleteBtn = e.target.closest('.meal-delete-btn');
    if (deleteBtn) {
      e.stopPropagation();
      e.preventDefault();
      onPlanEdit({ action: 'delete', slotKey: deleteBtn.dataset.slot });
    }
  });

  container.addEventListener('change', (e) => {
    const sel = e.target.closest('.meal-portions-select');
    if (!sel) return;
    e.stopPropagation();
    const val = sel.value;
    onPlanEdit({
      action: 'setPortions',
      slotKey: sel.dataset.slot,
      portions: val ? +val : null,
    });
  });

  mealActionsBound = true;
}

function formatPortionLabel(portions) {
  const n = Math.round(portions * 10) / 10;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function ensureResActionsContainer() {
  const top = document.querySelector('.res-top');
  if (!top) return null;

  let row = top.querySelector('.res-top-row');
  if (!row) {
    row = document.createElement('div');
    row.className = 'res-top-row';
    top.prepend(row);
  }

  const title = top.querySelector('.res-title');
  if (title && title.parentElement !== row) {
    row.prepend(title);
  }

  let toolbar = row.querySelector('.res-toolbar');
  if (!toolbar) {
    toolbar = document.createElement('div');
    toolbar.className = 'res-toolbar';
    row.appendChild(toolbar);
  }

  const icons = row.querySelector('.res-icons');
  if (icons && icons.parentElement !== toolbar) {
    toolbar.appendChild(icons);
  }

  let actions = document.getElementById('res-actions');
  if (actions && actions.parentElement !== toolbar) {
    actions.remove();
  }
  if (!actions) {
    actions = document.createElement('div');
    actions.id = 'res-actions';
    actions.className = 'res-actions';
  }
  if (!actions.parentElement) {
    if (icons) {
      toolbar.insertBefore(actions, icons);
    } else {
      toolbar.appendChild(actions);
    }
  }

  let menuBtn = document.getElementById('btn-plan-menu');
  if (!menuBtn) {
    menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'plan-menu-btn';
    menuBtn.id = 'btn-plan-menu';
    menuBtn.setAttribute('aria-label', 'Menu aanpassen');
    menuBtn.textContent = 'Acties';
    if (icons) {
      toolbar.insertBefore(menuBtn, icons);
    } else {
      toolbar.appendChild(menuBtn);
    }
  } else if (icons && menuBtn.nextElementSibling !== icons) {
    toolbar.insertBefore(menuBtn, icons);
  }

  top.querySelectorAll(':scope > #res-actions').forEach((el) => {
    if (el !== actions) el.remove();
  });

  return actions;
}

function planActionBtn(id, className, label, icon, { disabled = false, title = '' } = {}) {
  const attrs = [
    'type="button"',
    `id="${id}"`,
    `class="plan-action-btn ${className}"`,
    `aria-label="${label}"`,
  ];
  if (disabled) attrs.push('disabled');
  if (title) attrs.push(`title="${title}"`);
  return `<button ${attrs.join(' ')}><span class="plan-action-ico" aria-hidden="true">${icon}</span><span class="plan-action-lbl">${label}</span></button>`;
}

export function renderPlanActions(unlockedCount) {
  const actions = ensureResActionsContainer();
  if (!actions) return;

  const disabled = unlockedCount === 0;
  actions.innerHTML =
    planActionBtn('btn-regen-unlocked', 'regen-btn', 'Vervang', '🔄', {
      disabled,
      title: disabled ? 'Alles vastgehouden' : 'Vervang niet-vastgezette maaltijden',
    }) +
    planActionBtn('btn-shuffle', 'shuffle-btn', 'Nieuw', '🔀', {
      title: 'Nieuw menu',
    });

  const sheetRegen = document.getElementById('sheet-regen-unlocked');
  if (sheetRegen) {
    sheetRegen.disabled = disabled;
    sheetRegen.classList.toggle('share-opt-disabled', disabled);
    const sub = sheetRegen.querySelector('.share-opt-sub');
    if (sub) {
      sub.textContent = disabled
        ? 'Alles is vastgehouden — niets om te vervangen'
        : 'Behoud vastgehouden gerechten';
    }
  }
}

function renderPortionSelect(meal, householdPortions) {
  const defaultLabel = `Standaard (${formatPortionLabel(householdPortions)})`;
  let opts = `<option value="">${defaultLabel}</option>`;
  for (const p of PORTION_OPTIONS) {
  const selected = meal.portionOverride && Math.abs(meal.portions - p) < 0.01 ? ' selected' : '';
    opts += `<option value="${p}"${selected}>${p} porties</option>`;
  }
  return `<select class="meal-portions-select" data-slot="${meal.slotKey}" aria-label="Porties">${opts}</select>`;
}

export function renderResults(plan, settings) {
  const container = document.getElementById('res-content');
  if (!plan || !container) return;

  const totalSpend = plan.totalSpend ?? (plan.shopTotal + (plan.fuelCost || 0));
  const budget = budgetDelta(settings.budget, totalSpend);
  const maxSt = Math.max(...plan.stores.map((s) => s.total), 1);
  const best = plan.stores[0];
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const unlockedCount = countUnlockedSlots(
    plan.recipeIds,
    plan.lockedSlots || [],
    plan.deletedSlots || [],
    mealTypes,
  );
  const householdPortions = plan.householdPortions ?? settings.adults;

  let h = '';

  h += `<div class="disclaimer">ℹ️ Geschatte boodschappen- en brandstofprijzen. Geen live supermarktdata. Winkelranking is indicatief.</div>`;

  if (plan.withinBudgetCap === false) {
    h += `<div class="disclaimer budget-warn">⚠️ Zelfs het goedkoopste menu voor je keuzes overschrijdt je budget van €${f2(settings.budget)}. Probeer "Goedkoopst", minder maaltijden per dag, of een hoger budget.</div>`;
  } else if ((plan.budgetCap ?? getBudgetCap(settings)) - plan.shopTotal > 20) {
    h += `<div class="disclaimer budget-headroom">Je menu is geoptimaliseerd voor de laagste prijs. Met een hoger budget krijg je meer variatie en vleesgerechten — pas je budget aan en tik <strong>Nieuw</strong> om opnieuw te berekenen.</div>`;
  }

  renderPlanActions(unlockedCount);

  h += `<div class="sum-card"><div class="sum-grid">` +
    `<div class="sum-item"><div class="sum-val">€${f2(plan.shopTotal)}</div><div class="sum-lbl">Boodschappen</div></div>` +
    `<div class="sum-item"><div class="sum-val ${budget.cls}" id="sum-budget-val">${budget.text}</div><div class="sum-lbl" id="sum-budget-lbl">${budget.label}</div></div>` +
    `<div class="sum-item"><div class="sum-val">${plan.totalPersons}</div><div class="sum-lbl">Personen</div></div>` +
    `</div><div class="sum-best">` +
    `<span class="sum-best-l">Totaal incl. rit (${settings.dist}km ${settings.fuel})</span>` +
    `<span class="sum-best-v">€${f2(totalSpend)} — ${best ? best.name + ' €' + f2(best.total) : ''}</span>` +
    `</div></div>`;

  h += `<div class="sec-hdr">Maaltijden</div><div class="day-row">`;
  DAYS.forEach((d) => {
    h += `<button type="button" class="day-chip${d === currentDay ? ' on' : ''}" data-day="${d}">${d}</button>`;
  });
  h += `</div>`;
  h += `<button type="button" id="btn-lock-day" class="lock-day-btn">📌 Vasthouden hele dag</button>`;
  h += `<div id="meal-container">${renderMeals(plan, currentDay, householdPortions)}</div>`;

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
      document.getElementById('meal-container').innerHTML = renderMeals(plan, currentDay, householdPortions);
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
  document.querySelectorAll('.meal-card:not(.removed)').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.meal-actions') || e.target.closest('.recipe-btn')) return;
      const idx = +card.dataset.idx;
      const meal = plan.meals[idx];
      if (meal && !meal.removed) openRecipeModal(meal, meal.portions ?? plan.totalPersons);
    });
  });
  document.querySelectorAll('.recipe-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = +btn.closest('.meal-card').dataset.idx;
      const meal = plan.meals[idx];
      if (meal && !meal.removed) openRecipeModal(meal, meal.portions ?? plan.totalPersons);
    });
  });
}

function renderMeals(plan, day, householdPortions) {
  const dm = plan.meals
    .filter((m) => m.day === day)
    .sort((a, b) => MEAL_DISPLAY_ORDER.indexOf(a.type) - MEAL_DISPLAY_ORDER.indexOf(b.type));
  if (!dm.length) return '<p class="no-meals-msg">Geen maaltijden voor deze dag.</p>';

  return dm
    .map((meal) => {
      if (meal.removed) {
        return `<div class="meal-card removed" data-slot="${meal.slotKey}">` +
          `<div class="meal-head"><div><div class="meal-type">${meal.type}</div>` +
          `<div class="meal-name meal-name-empty">Geen maaltijd</div>` +
          `<div class="meal-tags"><span class="tag removed-tag">Verwijderd — geen boodschappen</span></div></div></div>` +
          `<div class="meal-body">` +
          `<div class="meal-actions">` +
          `<button type="button" class="meal-action-btn meal-replace-btn" data-slot="${meal.slotKey}">🔄 Maaltijd toevoegen</button>` +
          `</div></div></div>`;
      }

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
      if (meal.portionOverride) {
        tags += `<span class="tag portion-tag">${formatPortionLabel(meal.portions)} porties</span>`;
      }
      meal.tags.slice(0, 2).forEach((t) => {
        tags += `<span class="tag">${t}</span>`;
      });

      const lockedCls = meal.locked ? ' locked' : '';

      return `<div class="meal-card${lockedCls}" data-idx="${globalIdx}">` +
        `<div class="meal-head"><div><div class="meal-type">${meal.type}</div>` +
        `<div class="meal-name">${meal.name}</div><div class="meal-tags">${tags}</div></div>` +
        `<div class="meal-price">€${f2(meal.totalPrice)}</div></div>` +
        `<div class="meal-body">${ings}` +
        `<div class="meal-actions">` +
        `<button type="button" class="meal-action-btn meal-lock-btn${meal.locked ? ' on' : ''}" data-slot="${meal.slotKey}" title="Vasthouden">${meal.locked ? '✓ Vastgehouden' : '📌 Vasthouden'}</button>` +
        `<button type="button" class="meal-action-btn meal-replace-btn" data-slot="${meal.slotKey}">🔄 Vervangen</button>` +
        `<button type="button" class="meal-action-btn meal-delete-btn" data-slot="${meal.slotKey}">🗑️ Verwijderen</button>` +
        `<label class="meal-portions-label">Porties ${renderPortionSelect(meal, householdPortions)}</label>` +
        `</div>` +
        `<button type="button" class="recipe-btn">📖 Recept bekijken →</button></div></div>`;
    })
    .join('');
}

export function refreshShopTotal(plan) {
  plan.shopTotal = shoppingTotal(plan.shoppingList, plan.pantryChecked);
  plan.totalSpend = +(plan.shopTotal + (plan.fuelCost || 0)).toFixed(2);
  const row = document.querySelector('.shop-total-row strong');
  if (row) row.textContent = `€${f2(plan.shopTotal)}`;
  const sumVal = document.querySelector('.sum-grid .sum-item:first-child .sum-val');
  if (sumVal) sumVal.textContent = `€${f2(plan.shopTotal)}`;
  const budgetEl = document.getElementById('sum-budget-val');
  const budgetLbl = document.getElementById('sum-budget-lbl');
  const settingsBudget = parseFloat(document.getElementById('inp-budget')?.value) || 100;
  const planBudget = plan.planBudget ?? settingsBudget;
  let hint = document.getElementById('budget-regen-hint');
  if (Math.abs(settingsBudget - planBudget) >= 10) {
    if (!hint) {
      hint = document.createElement('div');
      hint.id = 'budget-regen-hint';
      hint.className = 'disclaimer budget-headroom';
      document.getElementById('res-content')?.prepend(hint);
    }
    hint.textContent =
      'Je budget is gewijzigd. Tik Nieuw om het menu opnieuw te berekenen met het nieuwe budget.';
    hint.hidden = false;
  } else if (hint) {
    hint.hidden = true;
  }
  if (budgetEl) {
    const budget = budgetDelta(settingsBudget, plan.totalSpend);
    budgetEl.textContent = budget.text;
    budgetEl.classList.remove('sum-val-under', 'sum-val-over');
    budgetEl.classList.add(budget.cls);
    if (budgetLbl) budgetLbl.textContent = budget.label;
  }
}

export function resetCurrentDay() {
  currentDay = 'Maandag';
}
