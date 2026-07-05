import './style.css';
import { buildWeekPlan, shufflePlan } from './core/planner.js';
import {
  loadState,
  setCurrentPlan,
  setDeck,
  togglePantryItem,
  updateCurrentPlanData,
  updateSettings,
  getWeekOf,
} from './core/storage.js';
import { getFuelDefaults } from './core/fuel.js';
import {
  restoreFormFromSettings,
  saveFormToSettings,
  readSettingsFromForm,
  updateBudgetTip,
  updateFuelFields,
  updateCarbuLink,
  bindWizardControls,
} from './ui/wizard.js';
import { renderResults, refreshShopTotal, resetCurrentDay, setPantryToggleHandler } from './ui/results.js';
import { openShareModal, closeShareModal, closeModal, closeRecipeModal } from './ui/recipeModal.js';
import { sharePlan, copyShoppingList } from './ui/share.js';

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
  document.getElementById('fab').classList.toggle('show', id === 'p-results');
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
  document.getElementById('fab').classList.toggle('show', prev === 'p-results');
}

function adj(key, d) {
  const min = key === 'adults' ? 1 : 0;
  const el = document.getElementById(`n-${key}`);
  const val = Math.max(min, (parseInt(el.textContent, 10) || 0) + d);
  el.textContent = String(val);
  const s = readSettingsFromForm();
  updateBudgetTip(s);
}

function togglePill(el) {
  const g = el.dataset.g;
  el.classList.toggle('on');
  const selected = [...document.querySelectorAll(`.pill[data-g="${g}"].on`)].map((p) => p.dataset.v);
  if (!selected.length) {
    el.classList.add('on');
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

function generate() {
  settings = saveFormToSettings();
  const state = loadState();

  currentPlan = buildWeekPlan({
    recipes: catalog.recipes,
    products: catalog.products,
    stores: catalog.stores,
    settings,
    deck: state.deck,
    mealHistory: state.mealHistory,
    pantryChecked: [],
  });

  setDeck(currentPlan.deck, currentPlan.mealHistory);
  setCurrentPlan({
    weekOf: currentPlan.weekOf,
    recipeIds: currentPlan.recipeIds,
    pantryChecked: [],
    planData: currentPlan,
  });

  resetCurrentDay();
  renderResults(currentPlan, settings);
  bindResultsActions();
  nav('p-results');
}

function shuffleMenu() {
  settings = readSettingsFromForm();
  const state = loadState();
  currentPlan = shufflePlan(state, catalog.recipes, catalog.products, catalog.stores, settings);
  setDeck(currentPlan.deck, currentPlan.mealHistory);
  setCurrentPlan({
    weekOf: currentPlan.weekOf,
    recipeIds: currentPlan.recipeIds,
    pantryChecked: [],
    planData: currentPlan,
  });
  resetCurrentDay();
  renderResults(currentPlan, settings);
  bindResultsActions();

  const btn = document.getElementById('btn-shuffle');
  if (btn) {
    btn.textContent = '✓ Nieuw menu geladen!';
    btn.classList.add('done');
    setTimeout(() => {
      btn.textContent = '🔀 Ander menu — zelfde voorkeuren';
      btn.classList.remove('done');
    }, 2000);
  }
  document.getElementById('res-scroll').scrollTop = 0;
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
  document.getElementById('btn-shuffle')?.addEventListener('click', shuffleMenu, { once: false });
  document.getElementById('btn-copy')?.addEventListener('click', async () => {
    await copyShoppingList(currentPlan, settings);
    const btn = document.getElementById('btn-copy');
    if (btn) {
      btn.textContent = '✅ Gekopieerd!';
      setTimeout(() => { btn.textContent = '📋 Kopieer'; }, 2200);
    }
  });
}

function tryRestorePlan() {
  const state = loadState();
  if (!state.currentPlan?.planData) return;
  if (state.currentPlan.weekOf !== getWeekOf()) return;
  currentPlan = state.currentPlan.planData;
  currentPlan.pantryChecked = state.currentPlan.pantryChecked || [];
  settings = state.settings;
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

  document.getElementById('btn-generate')?.addEventListener('click', generate);
  document.getElementById('btn-share-icon')?.addEventListener('click', openShareModal);
  document.getElementById('btn-fab-share')?.addEventListener('click', openShareModal);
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
  await loadCatalog();
  restoreFormFromSettings();
  settings = loadState().settings;

  bindWizardControls({
    adj,
    togglePill,
    setFuel,
    updateBudgetTip: () => updateBudgetTip(readSettingsFromForm()),
    updateCarbuLink: () => updateCarbuLink(readSettingsFromForm()),
  });

  setPantryToggleHandler(onPantryToggle);
  bindGlobalEvents();
  tryRestorePlan();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

init();
