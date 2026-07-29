import './style.css';
import { inject } from '@vercel/analytics';
import { buildWeekPlan, shufflePlan, rebuildPlanFromSlots, fillUnlockedSlots } from './core/planner.js';
import { appendHistory } from './core/deck.js';
import { getScale, aggregateShopping, shoppingTotal, buildRecipeCostIndex } from './core/products.js';
import {
  loadState,
  setCurrentPlan,
  setDeck,
  togglePantryItem,
  updateCurrentPlanData,
  updateSettings,
  getWeekOf,
  buildGenerationSnapshot,
  logGeneration,
  loadGenerationLog,
} from './core/storage.js';
import { getFuelDefaults } from './core/fuel.js';
import {
  restoreFormFromSettings,
  saveFormToSettings,
  readSettingsFromForm,
  updateBudgetTip,
  updateFuelFields,
  updateCarbuLink,
  updateOptimizeHint,
  bindWizardControls,
} from './ui/wizard.js';
import { renderResults, refreshShopTotal, resetCurrentDay, setPantryToggleHandler, setPlanEditHandler } from './ui/results.js';
import { openShareModal, closeShareModal, closeModal, closeRecipeModal, openPlanActionsModal, closePlanActionsModal } from './ui/recipeModal.js';
import { sharePlan, copyShoppingList } from './ui/share.js';
import {
  slotKey,
  parseSlotKey,
  normalizePlanMeta,
  getHouseholdPortions,
  cloneRecipeIds,
  getRecipeAt,
} from './core/slots.js';
import { DAYS } from './core/planner.js';

/** @type {object|null} */
let catalog = null;
/** @type {object|null} */
let currentPlan = null;
/** @type {object|null} */
let settings = null;

const HIST = ['p-splash'];

async function loadCatalog() {
  const [recipes, products, stores] = await Promise.all([
    fetch('/data/recipes.json').then((r) => r.json()),
    fetch('/data/products.json').then((r) => r.json()),
    fetch('/data/stores.json').then((r) => r.json()),
  ]);
  catalog = { recipes, products, stores };
  catalog.recipeCosts = buildRecipeCostIndex(recipes, products);
}

function nav(id) {
  const from = HIST[HIST.length - 1];
  if (from === id) return;
  const fromEl = document.getElementById(from);
  const toEl = document.getElementById(id);
  fromEl.classList.remove('show');
  fromEl.classList.add('left');
  toEl.classList.remove('right', 'left');
  toEl.classList.add('show');
  HIST.push(id);
}

function back() {
  if (HIST.length < 2) return;
  HIST.pop();
  const prev = HIST[HIST.length - 1];
  const curr = document.querySelector('.page.show');
  curr.classList.remove('show');
  curr.classList.add('right');
  const prevEl = document.getElementById(prev);
  prevEl.classList.remove('left', 'right');
  prevEl.classList.add('show');
}

function adj(key, d) {
  const min = key === 'adults' ? 1 : 0;
  const el = document.getElementById(`n-${key}`);
  const val = Math.max(min, (parseInt(el.textContent, 10) || 0) + d);
  el.textContent = String(val);
  const s = readSettingsFromForm();
  updateBudgetTip(s);
}

function setOptimize(el) {
  document.querySelectorAll('.pill[data-g="optimize"]').forEach((p) => p.classList.remove('on'));
  el.classList.add('on');
  const optimize = el.dataset.v;
  updateSettings({ optimize });
  updateOptimizeHint(optimize);
  updateBudgetTip(readSettingsFromForm());
}

function togglePill(el) {
  const g = el.dataset.g;
  el.classList.toggle('on');
  const selected = [...document.querySelectorAll(`.pill[data-g="${g}"].on`)].map((p) => p.dataset.v);
  if (!selected.length) {
    el.classList.add('on');
  }
  if (g === 'meals') {
    updateBudgetTip(readSettingsFromForm());
  }
}

function setFuel(el) {
  document.querySelectorAll('.pill[data-g="fuel"]').forEach((p) => p.classList.remove('on'));
  el.classList.add('on');
  const fuel = el.dataset.v;
  const priceEl = document.getElementById('inp-fuel-price');
  const consEl = document.getElementById('inp-fuel-cons');
  if (priceEl) delete priceEl.dataset.touched;
  if (consEl) delete consEl.dataset.touched;
  updateSettings({ fuel });
  updateFuelFields(fuel, loadState().settings);
  updateCarbuLink({ ...readSettingsFromForm(), fuel });
}

function recordPlanGeneration(source, plan, extra = {}) {
  logGeneration(buildGenerationSnapshot({ source, settings, plan, extra }));
}

function generate() {
  settings = saveFormToSettings();
  const state = loadState();

  currentPlan = buildWeekPlan({
    recipes: catalog.recipes,
    products: catalog.products,
    stores: catalog.stores,
    settings,
    deck: state.deck,
    mealHistory: [],
    pantryChecked: [],
    recipeCosts: catalog.recipeCosts,
  });

  setDeck(currentPlan.deck, currentPlan.mealHistory);
  setCurrentPlan({
    weekOf: currentPlan.weekOf,
    recipeIds: currentPlan.recipeIds,
    pantryChecked: [],
    lockedSlots: [],
    portionOverrides: {},
    deletedSlots: [],
    planData: currentPlan,
  });

  recordPlanGeneration('generate', currentPlan);
  resetCurrentDay();
  renderResults(currentPlan, settings);
  bindResultsActions();
  nav('p-results');
}

function shuffleMenu() {
  settings = readSettingsFromForm();
  const state = loadState();
  currentPlan = shufflePlan(state, catalog.recipes, catalog.products, catalog.stores, settings, catalog.recipeCosts);
  setDeck(currentPlan.deck, currentPlan.mealHistory);
  setCurrentPlan({
    weekOf: currentPlan.weekOf,
    recipeIds: currentPlan.recipeIds,
    pantryChecked: [],
    lockedSlots: [],
    portionOverrides: {},
    deletedSlots: [],
    planData: currentPlan,
  });
  recordPlanGeneration('shuffle', currentPlan);
  resetCurrentDay();
  renderResults(currentPlan, settings);
  bindResultsActions();

  const btn = document.getElementById('btn-shuffle');
  if (btn) {
    btn.innerHTML = '<span class="plan-action-ico" aria-hidden="true">✓</span><span class="plan-action-lbl">Geladen</span>';
    btn.classList.add('done');
    setTimeout(() => {
      btn.innerHTML = '<span class="plan-action-ico" aria-hidden="true">🔀</span><span class="plan-action-lbl">Nieuw</span>';
      btn.classList.remove('done');
    }, 2000);
  }
  closePlanActionsModal();
  showToast('Nieuw menu geladen');
  document.getElementById('res-scroll').scrollTop = 0;
}

function persistPlanMeta(planMeta) {
  setCurrentPlan(planMeta);
  updateCurrentPlanData(planMeta.planData);
}

function applyPlanEdit({ action, slotKey: key, portions, dayIndex }) {
  if (!currentPlan || !catalog) return;

  settings = readSettingsFromForm();
  const state = loadState();
  const meta = normalizePlanMeta(state.currentPlan);
  let { lockedSlots, portionOverrides, deletedSlots } = meta;
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const pantryChecked = state.currentPlan?.pantryChecked || currentPlan.pantryChecked || [];
  let fillTarget = null;
  let toast = null;
  let failedSlots = [];
  let recipeIds = cloneRecipeIds(
    state.currentPlan?.recipeIds || currentPlan.recipeIds,
    mealTypes,
  );
  const beforeReplaceId = action === 'replace' ? getRecipeAt(recipeIds, key) : null;

  switch (action) {
    case 'toggleLock': {
      if (lockedSlots.includes(key)) {
        lockedSlots = lockedSlots.filter((k) => k !== key);
      } else {
        lockedSlots = [...lockedSlots, key];
      }
      break;
    }
    case 'delete': {
      const { type, dayIndex: di } = parseSlotKey(key);
      if (!recipeIds[type]) recipeIds[type] = Array(7).fill(null);
      recipeIds[type] = [...recipeIds[type]];
      recipeIds[type][di] = null;
      deletedSlots = [...new Set([...deletedSlots, key])];
      lockedSlots = lockedSlots.filter((k) => k !== key);
      const nextOverrides = { ...portionOverrides };
      delete nextOverrides[key];
      portionOverrides = nextOverrides;
      break;
    }
    case 'replace':
      fillTarget = [key];
      lockedSlots = lockedSlots.filter((k) => k !== key);
      deletedSlots = deletedSlots.filter((k) => k !== key);
      break;
    case 'regenerateUnlocked':
      fillTarget = null;
      break;
    case 'setPortions': {
      const household = getHouseholdPortions(settings);
      const nextOverrides = { ...portionOverrides };
      if (portions == null || Math.abs(portions - household) < 0.01) {
        delete nextOverrides[key];
      } else {
        nextOverrides[key] = portions;
      }
      portionOverrides = nextOverrides;
      break;
    }
    case 'lockDay': {
      const di = dayIndex ?? DAYS.indexOf(key);
      if (di < 0) break;
      for (const type of mealTypes) {
        const sk = slotKey(type, di);
        if (deletedSlots.includes(sk)) continue;
        if (!recipeIds[type]?.[di]) continue;
        if (!lockedSlots.includes(sk)) lockedSlots = [...lockedSlots, sk];
      }
      break;
    }
    default:
      return;
  }

  if (action === 'replace' || action === 'regenerateUnlocked') {
    const fillResult = fillUnlockedSlots({
      recipeIds,
      lockedSlots,
      deletedSlots,
      portionOverrides,
      targetSlots: fillTarget,
      recipes: catalog.recipes,
      products: catalog.products,
      settings,
      mealHistory: state.mealHistory,
      recipeCosts: catalog.recipeCosts,
      pantryChecked,
    });
    recipeIds = fillResult.recipeIds;
    failedSlots = fillResult.failedSlots;
    if (fillResult.newDrawnIds.length) {
      const newHistory = appendHistory(state.mealHistory, fillResult.newDrawnIds);
      setDeck(state.deck, newHistory);
    }
    if (fillResult.failedSlots.length) {
      toast = 'Geen alternatief gevonden voor deze maaltijd.';
    } else if (action === 'replace') {
      const afterReplaceId = getRecipeAt(recipeIds, key);
      if (beforeReplaceId === afterReplaceId) {
        toast = 'Geen ander recept beschikbaar. Probeer je voorkeuren aan te passen.';
      }
    }
  }

  currentPlan = rebuildPlanFromSlots({
    recipeIds,
    lockedSlots,
    portionOverrides,
    deletedSlots,
    recipes: catalog.recipes,
    products: catalog.products,
    stores: catalog.stores,
    settings,
    pantryChecked,
    deck: state.deck,
    mealHistory: loadState().mealHistory,
    weekOf: state.currentPlan?.weekOf || currentPlan.weekOf,
  });

  persistPlanMeta({
    weekOf: currentPlan.weekOf,
    recipeIds: currentPlan.recipeIds,
    pantryChecked,
    lockedSlots,
    portionOverrides,
    deletedSlots,
    planData: currentPlan,
  });

  recordPlanGeneration(`edit:${action}`, currentPlan, {
    failedSlots,
    toast,
  });
  renderResults(currentPlan, settings);
  bindResultsActions();

  if (toast) showToast(toast);
}

function showToast(msg) {
  let el = document.getElementById('plan-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'plan-toast';
    el.className = 'plan-toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2800);
}

function onPantryToggle(productId) {
  togglePantryItem(productId);
  const state = loadState();
  if (!currentPlan) return;
  currentPlan.pantryChecked = state.currentPlan?.pantryChecked || [];
  updateCurrentPlanData(currentPlan);
  refreshShopTotal(currentPlan);
  document.querySelectorAll('.shop-item').forEach((row) => {
    const cb = row.querySelector('.pantry-cb');
    if (!cb) return;
    const checked = currentPlan.pantryChecked.includes(cb.dataset.id);
    cb.checked = checked;
    row.classList.toggle('checked', checked);
  });
}

function bindResultsActions() {
  const shuffleBtn = document.getElementById('btn-shuffle');
  if (shuffleBtn) {
    shuffleBtn.onclick = shuffleMenu;
  }
  const regenBtn = document.getElementById('btn-regen-unlocked');
  if (regenBtn) {
    regenBtn.onclick = () => {
      applyPlanEdit({ action: 'regenerateUnlocked' });
    };
  }
  const planMenuBtn = document.getElementById('btn-plan-menu');
  if (planMenuBtn) {
    planMenuBtn.onclick = openPlanActionsModal;
  }
  const sheetRegen = document.getElementById('sheet-regen-unlocked');
  if (sheetRegen) {
    sheetRegen.onclick = () => {
      if (sheetRegen.disabled) return;
      closePlanActionsModal();
      applyPlanEdit({ action: 'regenerateUnlocked' });
    };
  }
  const sheetShuffle = document.getElementById('sheet-shuffle');
  if (sheetShuffle) {
    sheetShuffle.onclick = shuffleMenu;
  }
  document.getElementById('btn-lock-day')?.addEventListener('click', () => {
    const di = DAYS.indexOf(document.querySelector('.day-chip.on')?.dataset.day || 'Maandag');
    applyPlanEdit({ action: 'lockDay', dayIndex: di });
  });
  document.getElementById('btn-copy')?.addEventListener('click', async () => {
    await copyShoppingList(currentPlan, settings);
    const btn = document.getElementById('btn-copy');
    if (btn) {
      btn.textContent = '✅ Gekopieerd!';
      setTimeout(() => { btn.textContent = '📋 Kopieer'; }, 2200);
    }
  });
}

function syncPlanShopping(plan, recipes, products, settings) {
  const defaultScale = getScale(settings);
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const groceryMeals =
    mealTypes.length === 1 && mealTypes[0] === 'avondmaal'
      ? (plan.meals || []).filter((m) => m.type === 'Avondmaal')
      : plan.meals || [];

  if (!groceryMeals.length) {
    return false;
  }

  plan.shoppingList = aggregateShopping(groceryMeals, products, defaultScale);
  plan.shopTotal = shoppingTotal(plan.shoppingList, plan.pantryChecked || []);
  return true;
}

function tryRestorePlan() {
  const state = loadState();
  if (!state.currentPlan?.planData) return;
  if (state.currentPlan.weekOf !== getWeekOf()) return;
  currentPlan = state.currentPlan.planData;
  currentPlan.pantryChecked = state.currentPlan.pantryChecked || [];
  currentPlan.lockedSlots = state.currentPlan.lockedSlots || [];
  currentPlan.portionOverrides = state.currentPlan.portionOverrides || {};
  currentPlan.deletedSlots = state.currentPlan.deletedSlots || [];
  settings = state.settings;
  syncPlanShopping(currentPlan, catalog.recipes, catalog.products, settings);
  updateCurrentPlanData(currentPlan);
  renderResults(currentPlan, settings);
  bindResultsActions();
}

function bindGlobalEvents() {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => nav(el.dataset.nav));
  });
  document.querySelectorAll('[data-back]').forEach((el) => {
    el.addEventListener('click', back);
  });
  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.close));
  });

  document.getElementById('modal-recipe')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-recipe') closeRecipeModal();
  });
  document.getElementById('modal-share')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-share') closeShareModal();
  });
  document.getElementById('modal-plan-actions')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-plan-actions') closePlanActionsModal();
  });

  document.getElementById('btn-generate')?.addEventListener('click', generate);
  document.getElementById('btn-share-icon')?.addEventListener('click', openShareModal);
  document.getElementById('btn-do-share')?.addEventListener('click', async () => {
    closeShareModal();
    await sharePlan(currentPlan, settings);
  });
  document.getElementById('btn-copy-list')?.addEventListener('click', async () => {
    closeShareModal();
    await copyShoppingList(currentPlan, settings);
    alert('✅ Boodschappenlijst gekopieerd!');
  });
}

async function init() {
  inject();
  await loadCatalog();
  restoreFormFromSettings();
  settings = loadState().settings;

  if (import.meta.env.DEV) {
    window.__mealPlannerGenerationLog = loadGenerationLog;
  }

  bindWizardControls({
    adj,
    togglePill,
    setFuel,
    setOptimize,
    updateBudgetTip: () => updateBudgetTip(readSettingsFromForm()),
    updateCarbuLink: () => updateCarbuLink(readSettingsFromForm()),
  });

  setPantryToggleHandler(onPantryToggle);
  setPlanEditHandler(applyPlanEdit);
  bindGlobalEvents();
  tryRestorePlan();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

init();
