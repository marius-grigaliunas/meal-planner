import {
  ensureDeck,
  drawWeek,
  appendHistory,
  filterRecipesForMealType,
  getActivePrefGroups,
} from './deck.js';
import {
  pickCoordinatedBudgetDraw,
  finalizeBudgetDraw,
  getBudgetCap,
  getEstimatedFuel,
  rankedPool,
  pickPoolForSlot,
  ensureDayVariety,
  fitPlanToBudget,
  hasSameDayDuplicate,
  ensureConsecutiveVariety,
  hasConsecutiveDuplicate,
} from './budget.js';
import { getScale, aggregateShopping, calcMealCost, shoppingTotal } from './products.js';
import { rankStores, TIPS } from './stores.js';
import { getWeekOf } from './storage.js';
import {
  slotKey,
  parseSlotKey,
  getSlotScale,
  getSlotPortions,
  getHouseholdPortions,
  ensureRecipeIdArrays,
} from './slots.js';

export const DAYS = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];

const MEAL_LABELS = {
  avondmaal: 'Avondmaal',
  lunch: 'Lunch',
  ontbijt: 'Ontbijt',
};

export const MEAL_TYPE_ORDER = ['ontbijt', 'lunch', 'avondmaal'];

function normalizeRecipeIds(recipeIds) {
  if (Array.isArray(recipeIds)) return { avondmaal: [...recipeIds] };
  return recipeIds || {};
}

function drawForMealType(type, recipes, settings, deck, mealHistory, forcedIds, products, scale, recipeCosts) {
  if (forcedIds?.length === 7) return { drawn: forcedIds, remaining: deck };

  const pool = filterRecipesForMealType(recipes, settings, type, products, scale, recipeCosts);
  const poolIds = pool.map((r) => r.id);
  const d = ensureDeck(poolIds, type === 'avondmaal' ? deck : [], mealHistory);
  const result = drawWeek(d, 7);
  return result;
}

function drawAllMealTypes({ recipes, products, settings, deck, mealHistory, recipeIds = null, skipBudgetFit = false, recipeCosts = null }) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const forced = normalizeRecipeIds(recipeIds);
  const scale = getScale(settings);
  const allForced = mealTypes.every((type) => forced[type]?.length === 7);
  let drawnByType = {};
  let newDeck = deck;

  if (allForced) {
    for (const type of MEAL_TYPE_ORDER) {
      if (!mealTypes.includes(type)) continue;
      drawnByType[type] = [...forced[type]];
    }
  } else if (skipBudgetFit) {
    for (const type of MEAL_TYPE_ORDER) {
      if (!mealTypes.includes(type)) continue;
      const forcedIds = forced[type];
      const result = drawForMealType(type, recipes, settings, newDeck, mealHistory, forcedIds, products, scale, recipeCosts);
      drawnByType[type] = result.drawn;
      if (type === 'avondmaal') newDeck = result.remaining;
    }
  } else {
    drawnByType = pickCoordinatedBudgetDraw(recipes, settings, products, scale, mealHistory, recipeCosts);
    const finalized = finalizeBudgetDraw(drawnByType, recipes, products, settings, [], recipeCosts, {}, mealHistory);
    drawnByType = finalized.drawnByType;
  }

  if (mealTypes.includes('avondmaal')) {
    const poolIds = filterRecipesForMealType(recipes, settings, 'avondmaal', products, scale, recipeCosts).map((r) => r.id);
    const d = ensureDeck(poolIds, deck, mealHistory);
    const drawnSet = new Set(drawnByType.avondmaal || []);
    newDeck = d.filter((id) => !drawnSet.has(id));
  }

  const allDrawn = Object.values(drawnByType).flat().filter(Boolean);

  return {
    drawnByType,
    newDeck,
    newHistory: appendHistory(mealHistory, allDrawn),
    mealTypes,
  };
}

export function rebuildPlanFromSlots({
  recipeIds,
  lockedSlots = [],
  portionOverrides = {},
  deletedSlots = [],
  recipes,
  products,
  stores,
  settings,
  pantryChecked = [],
  deck = [],
  mealHistory = [],
  weekOf = null,
}) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const normalized = ensureRecipeIdArrays(normalizeRecipeIds(recipeIds), mealTypes);
  const defaultScale = getScale(settings);
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));
  const lockedSet = new Set(lockedSlots);
  const deletedSet = new Set(deletedSlots);
  const orderedTypes = MEAL_TYPE_ORDER.filter((t) => mealTypes.includes(t));
  const householdPortions = getHouseholdPortions(settings);

  const meals = [];
  DAYS.forEach((day, di) => {
    orderedTypes.forEach((type) => {
      const key = slotKey(type, di);
      if (deletedSet.has(key) || normalized[type][di] == null) {
        meals.push({
          day,
          dayIndex: di,
          type: MEAL_LABELS[type] || 'Avondmaal',
          mealType: type,
          slotKey: key,
          removed: true,
          locked: false,
          portions: getHouseholdPortions(settings),
          scale: getScale(settings),
          portionOverride: false,
          recipeId: null,
          name: 'Maaltijd verwijderd',
          time: '',
          kcal: 0,
          kid: false,
          tags: [],
          ingredients: [],
          totalPrice: 0,
          steps: [],
        });
        return;
      }
      const recipe = recipeMap[normalized[type][di]];
      if (!recipe) return;

      const scale = getSlotScale(settings, portionOverrides, key);
      const portions = getSlotPortions(settings, portionOverrides, key);
      const { ingredients, totalPrice } = calcMealCost(recipe, products, scale);

      meals.push({
        day,
        dayIndex: di,
        type: MEAL_LABELS[type] || 'Avondmaal',
        mealType: type,
        slotKey: key,
        locked: lockedSet.has(key),
        portions,
        scale,
        portionOverride: portionOverrides[key] != null,
        recipeId: recipe.id,
        name: recipe.name,
        time: `${recipe.time} min`,
        kcal: Math.round(recipe.kcal * scale),
        kid: recipe.kid,
        tags: recipe.tags,
        ingredients,
        totalPrice,
        steps: recipe.steps,
        tip: recipe.tip,
      });
    });
  });

  const groceryMeals =
    mealTypes.length === 1 && mealTypes[0] === 'avondmaal'
      ? meals.filter((m) => m.type === 'Avondmaal' && !m.removed)
      : meals.filter((m) => !m.removed);
  const groceryTotal = groceryMeals.reduce((s, m) => s + m.totalPrice, 0);
  const shoppingList = aggregateShopping(groceryMeals, products, defaultScale);
  const shopTotal = shoppingTotal(shoppingList, pantryChecked);
  const storesRanked = rankStores(stores, shopTotal, settings);
  const budgetCap = getBudgetCap(settings);
  const fuelCost = getEstimatedFuel(settings);
  const totalSpend = +(shopTotal + fuelCost).toFixed(2);

  return {
    meals,
    stores: storesRanked,
    shoppingList,
    tips: TIPS,
    groceryTotal,
    shopTotal,
    budgetCap,
    withinBudgetCap: shopTotal <= budgetCap && totalSpend <= (+settings.budget || 100),
    planBudget: +settings.budget || 100,
    fuelCost,
    totalSpend,
    totalPersons: settings.adults + settings.baby + settings.peuter + settings.kleuter + settings.kind,
    householdPortions,
    recipeIds: normalized,
    lockedSlots: [...lockedSlots],
    portionOverrides: { ...portionOverrides },
    deletedSlots: [...deletedSlots],
    deck,
    mealHistory,
    weekOf: weekOf || getWeekOf(),
    pantryChecked,
  };
}

export function fillUnlockedSlots({
  recipeIds,
  lockedSlots = [],
  deletedSlots = [],
  portionOverrides = {},
  targetSlots = null,
  recipes,
  products,
  settings,
  mealHistory,
  recipeCosts,
  pantryChecked = [],
}) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const next = ensureRecipeIdArrays(normalizeRecipeIds(recipeIds), mealTypes);
  const lockedSet = new Set(lockedSlots);
  const deletedSet = new Set(deletedSlots);
  const scale = getScale(settings);
  const slotConstraints = { lockedSlots, deletedSlots, portionOverrides };
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));
  const isSingleReplace = targetSlots?.length === 1;
  const beforeIds = JSON.stringify(next);

  for (const type of mealTypes) {
    for (let di = 0; di < 7; di++) {
      const key = slotKey(type, di);
      if (deletedSet.has(key)) next[type][di] = null;
    }
  }

  let fitted;
  if (isSingleReplace) {
    const { type, di, key } = (() => {
      const k = targetSlots[0];
      const { type: t, dayIndex } = parseSlotKey(k);
      return { type: t, di: dayIndex, key: k };
    })();

    const usedOnDay = new Set(
      MEAL_TYPE_ORDER.filter((t) => mealTypes.includes(t))
        .map((t) => next[t]?.[di])
        .filter(Boolean),
    );
    const currentId = next[type]?.[di];
    if (currentId) usedOnDay.delete(currentId);

    const { proteins, styles } = getActivePrefGroups(settings);
    const totalSlots = mealTypes.length * 7;
    const pool = pickPoolForSlot(
      recipes,
      settings,
      type,
      products,
      scale,
      mealHistory,
      recipeCosts,
      recipeMap,
      next,
      proteins,
      styles,
      totalSlots,
    );

    const pick =
      pool.find((p) => p.id !== currentId && !usedOnDay.has(p.id)) ||
      pool.find((p) => p.id !== currentId) ||
      pool[0];

    if (pick) next[type][di] = pick.id;

    fitted = ensureDayVariety(next, recipes, products, settings, recipeCosts, slotConstraints);
    const budgetFit = fitPlanToBudget(
      fitted,
      recipes,
      products,
      settings,
      pantryChecked,
      recipeCosts,
      slotConstraints,
      mealHistory,
    );
    fitted = ensureDayVariety(budgetFit.drawnByType, recipes, products, settings, recipeCosts, slotConstraints);
    fitted = ensureConsecutiveVariety(
      fitted,
      recipes,
      products,
      settings,
      recipeCosts,
      slotConstraints,
      mealHistory,
      pantryChecked,
    );
  } else {
    let drawnByType = pickCoordinatedBudgetDraw(
      recipes,
      settings,
      products,
      scale,
      mealHistory,
      recipeCosts,
    );

    for (const type of MEAL_TYPE_ORDER) {
      if (!mealTypes.includes(type)) continue;
      for (let di = 0; di < 7; di++) {
        const key = slotKey(type, di);
        if (deletedSet.has(key)) {
          drawnByType[type][di] = null;
        } else if (lockedSet.has(key) && next[type]?.[di]) {
          drawnByType[type][di] = next[type][di];
        }
      }
    }

    const finalized = finalizeBudgetDraw(
      drawnByType,
      recipes,
      products,
      settings,
      pantryChecked,
      recipeCosts,
      slotConstraints,
      mealHistory,
    );
    fitted = finalized.drawnByType;
  }

  if (hasSameDayDuplicate(fitted, mealTypes)) {
    fitted = ensureDayVariety(fitted, recipes, products, settings, recipeCosts, slotConstraints);
  }
  if (hasConsecutiveDuplicate(fitted, mealTypes)) {
    fitted = ensureConsecutiveVariety(
      fitted,
      recipes,
      products,
      settings,
      recipeCosts,
      slotConstraints,
      mealHistory,
      pantryChecked,
    );
  }

  const newDrawnIds = [];
  const after = ensureRecipeIdArrays(fitted, mealTypes);
  const before = JSON.parse(beforeIds);
  for (const type of mealTypes) {
    for (let di = 0; di < 7; di++) {
      const key = slotKey(type, di);
      if (lockedSet.has(key) || deletedSet.has(key)) continue;
      if (before[type]?.[di] !== after[type]?.[di] && after[type]?.[di]) {
        newDrawnIds.push(after[type][di]);
      }
    }
  }

  return {
    recipeIds: after,
    newDrawnIds,
    failedSlots: isSingleReplace && !newDrawnIds.length && targetSlots?.length ? targetSlots : [],
  };
}

export function buildWeekPlan({
  recipes,
  products,
  stores,
  settings,
  deck,
  mealHistory,
  recipeIds = null,
  pantryChecked = [],
  skipBudgetFit = false,
  recipeCosts = null,
  lockedSlots = [],
  portionOverrides = {},
  deletedSlots = [],
}) {
  const { drawnByType, newDeck, newHistory } = drawAllMealTypes({
    recipes,
    products,
    settings,
    deck,
    mealHistory,
    recipeIds,
    skipBudgetFit,
    recipeCosts,
  });

  return rebuildPlanFromSlots({
    recipeIds: drawnByType,
    lockedSlots,
    portionOverrides,
    deletedSlots,
    recipes,
    products,
    stores,
    settings,
    pantryChecked,
    deck: newDeck,
    mealHistory: newHistory,
    weekOf: getWeekOf(),
  });
}

export function shufflePlan(state, recipes, products, stores, settings, recipeCosts = null) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const scale = getScale(settings);
  const lockedSlots = state.currentPlan?.lockedSlots || [];
  const portionOverrides = state.currentPlan?.portionOverrides || {};
  const deletedSlots = state.currentPlan?.deletedSlots || [];
  const slotConstraints = { lockedSlots, deletedSlots, portionOverrides };

  const currentIds = normalizeRecipeIds(state.currentPlan?.recipeIds);
  const previousPlanIds = Object.values(currentIds).flat().filter(Boolean);

  let drawnByType = pickCoordinatedBudgetDraw(
    recipes,
    settings,
    products,
    scale,
    state.mealHistory,
    recipeCosts,
    { excludePlanIds: previousPlanIds },
  );
  for (const type of MEAL_TYPE_ORDER) {
    if (!mealTypes.includes(type)) continue;
    for (let di = 0; di < 7; di++) {
      const key = slotKey(type, di);
      if (lockedSlots.includes(key) && currentIds[type]?.[di]) {
        drawnByType[type][di] = currentIds[type][di];
      }
    }
  }

  const fitted = finalizeBudgetDraw(
    drawnByType,
    recipes,
    products,
    settings,
    [],
    recipeCosts,
    slotConstraints,
    state.mealHistory,
  );

  const allDrawn = Object.values(fitted.drawnByType).flat().filter(Boolean);
  const newHistory = appendHistory(state.mealHistory, allDrawn);

  let newDeck = state.deck;
  if (mealTypes.includes('avondmaal')) {
    const poolIds = filterRecipesForMealType(recipes, settings, 'avondmaal', products, scale, recipeCosts).map(
      (r) => r.id,
    );
    const d = ensureDeck(poolIds, state.deck, state.mealHistory);
    const drawnSet = new Set(fitted.drawnByType.avondmaal || []);
    newDeck = d.filter((id) => !drawnSet.has(id));
  }

  return buildWeekPlan({
    recipes,
    products,
    stores,
    settings,
    deck: newDeck,
    mealHistory: newHistory,
    recipeIds: fitted.drawnByType,
    pantryChecked: [],
    skipBudgetFit: true,
    recipeCosts,
    lockedSlots,
    portionOverrides,
    deletedSlots,
  });
}
