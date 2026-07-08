const KEY = 'smakelijkplan_v1';
const GENERATION_LOG_KEY = 'smakelijkplan_generation_log';
const MAX_GENERATION_LOG_ENTRIES = 100;

export const DEFAULT_SETTINGS = {
  adults: 2,
  baby: 0,
  peuter: 0,
  kleuter: 0,
  kind: 0,
  meals: ['avondmaal'],
  prefs: ['gevarieerd', 'vlees'],
  optimize: 'price',
  budget: 100,
  city: 'Kallo',
  postcode: '9120',
  dist: 16,
  fuel: 'benzine',
  fuelPricePerLiter: 1.72,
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

export function loadGenerationLog() {
  try {
    const raw = localStorage.getItem(GENERATION_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearGenerationLog() {
  localStorage.removeItem(GENERATION_LOG_KEY);
}

export function buildGenerationSnapshot({ source, settings, plan, extra = {} }) {
  const meals = (plan.meals || []).map((m) => ({
    day: m.day,
    mealType: m.mealType,
    slotKey: m.slotKey,
    recipeId: m.recipeId,
    name: m.name,
    removed: Boolean(m.removed),
    locked: Boolean(m.locked),
    totalPrice: m.totalPrice,
  }));

  return {
    at: new Date().toISOString(),
    source,
    settings: { ...settings },
    weekOf: plan.weekOf,
    recipeIds: plan.recipeIds,
    lockedSlots: plan.lockedSlots || [],
    deletedSlots: plan.deletedSlots || [],
    portionOverrides: plan.portionOverrides || {},
    meals,
    shopTotal: plan.shopTotal,
    groceryTotal: plan.groceryTotal,
    budgetCap: plan.budgetCap,
    withinBudgetCap: plan.withinBudgetCap,
    fuelCost: plan.fuelCost,
    totalSpend: plan.totalSpend,
    deckSize: plan.deck?.length ?? 0,
    mealHistorySize: plan.mealHistory?.length ?? 0,
    ...extra,
  };
}

export function logGeneration(snapshot) {
  const log = loadGenerationLog();
  log.push({ id: Date.now(), ...snapshot });

  while (log.length > MAX_GENERATION_LOG_ENTRIES) {
    log.shift();
  }

  try {
    localStorage.setItem(GENERATION_LOG_KEY, JSON.stringify(log));
    return log;
  } catch {
    while (log.length > 1) {
      log.shift();
      try {
        localStorage.setItem(GENERATION_LOG_KEY, JSON.stringify(log));
        return log;
      } catch {
        /* keep trimming */
      }
    }
    return log;
  }
}
