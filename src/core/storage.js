const KEY = 'smakelijkplan_v1';

export const DEFAULT_SETTINGS = {
  adults: 2,
  baby: 0,
  peuter: 0,
  kleuter: 0,
  kind: 0,
  meals: ['avondmaal'],
  prefs: ['gevarieerd', 'vlees'],
  budget: 100,
  city: 'Kallo',
  postcode: '9120',
  dist: 16,
  fuel: 'benzine',
  fuelPricePerLiter: 1.7,
  fuelConsumption: 6.5,
  collectGo: false,
};

function emptyState() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    deck: [],
    mealHistory: [],
    currentPlan: null,
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    return {
      ...emptyState(),
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
    };
  } catch {
    return emptyState();
  }
}

export function saveState(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function updateSettings(partial) {
  const state = loadState();
  state.settings = { ...state.settings, ...partial };
  saveState(state);
  return state;
}

export function setCurrentPlan(planMeta) {
  const state = loadState();
  state.currentPlan = planMeta;
  saveState(state);
}

export function updateCurrentPlanData(planData) {
  const state = loadState();
  if (state.currentPlan) {
    state.currentPlan.planData = planData;
    saveState(state);
  }
}

export function setDeck(deck, mealHistory) {
  const state = loadState();
  state.deck = deck;
  state.mealHistory = mealHistory;
  saveState(state);
}

export function togglePantryItem(productId) {
  const state = loadState();
  if (!state.currentPlan) return state;
  const checked = new Set(state.currentPlan.pantryChecked || []);
  if (checked.has(productId)) checked.delete(productId);
  else checked.add(productId);
  state.currentPlan.pantryChecked = [...checked];
  saveState(state);
  return state;
}

export function getWeekOf() {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(now.setDate(diff));
  return monday.toISOString().slice(0, 10);
}
