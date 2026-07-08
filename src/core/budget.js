import {
  filterRecipesForMealType,
  prefScore,
  canSubstituteRecipe,
  matchesProteinPref,
  matchesStylePref,
  getActivePrefGroups,
  hasFilteringPrefs,
  isHeavyDinner,
  recipeHasFruit,
  isChickenRecipe,
  isOntbijtAppropriate,
  isLunchAppropriate,
} from './deck.js';
import { calcFuelCost } from './fuel.js';
import { getScale, calcMealCost, aggregateShopping, shoppingTotal } from './products.js';
import { slotKey, getSlotScale } from './slots.js';

const TASTE_TAGS = ['comfort', 'pasta', 'aziatisch', 'gevarieerd'];
const MAX_REPEATS_PER_WEEK = 2;
const REPEAT_PENALTY_EUR = 2;
const PREF_SCORE_MULTIPLIER = 3;
const HEADROOM_UPGRADE_THRESHOLD = 15;
const CHICKEN_SCORE_BOOST = 3;
const HISTORY_PENALTY = 8;
const CONSECUTIVE_PENALTY = 10;
const SLOT_WEEK_PENALTY = 6;

const MEAL_TYPE_BUDGET_SHARE = {
  ontbijt: 0.15,
  lunch: 0.3,
  avondmaal: 0.55,
};

function getMaxRepeats(settings) {
  const slots = (settings.meals?.length || 1) * 7;
  if (settings.optimize === 'price' && slots >= 21) return 3;
  return MAX_REPEATS_PER_WEEK;
}

function isPremiumMeal(recipe, cost, settings, mealType = 'avondmaal') {
  if (settings.optimize !== 'price') return isHeavyDinner(recipe);
  const ceiling = getMealTypeCeiling(settings, mealType);
  return cost > ceiling * 1.35 || isHeavyDinner(recipe) || recipe.time >= 35;
}

function premiumCountOnDay(drawnByType, mealTypes, di, recipeMap, products, scale, recipeCosts, settings) {
  let count = 0;
  for (const type of MEAL_TYPE_ORDER) {
    if (!mealTypes.includes(type)) continue;
    const id = drawnByType[type]?.[di];
    const recipe = recipeMap[id];
    if (!recipe) continue;
    const cost = recipeCost(recipe, products, scale, recipeCosts);
    if (isPremiumMeal(recipe, cost, settings, type)) count++;
  }
  return count;
}

function quotaSortedPool(pool, recipeMap, settings, weekCounts, prefs, matchFn, totalSlots) {
  if (!prefs.length) return pool;
  const minPer = quotaMinPerPref(prefs.length, totalSlots);
  return [...pool].sort((a, b) => {
    const ra = recipeMap[a.id];
    const rb = recipeMap[b.id];
    const aPref = prefs.find((p) => matchFn(ra, p, settings));
    const bPref = prefs.find((p) => matchFn(rb, p, settings));
    const aNeed = aPref && (weekCounts[aPref] || 0) < minPer;
    const bNeed = bPref && (weekCounts[bPref] || 0) < minPer;
    if (aNeed !== bNeed) return aNeed ? -1 : 1;
    if (aNeed && bNeed && aPref && bPref) {
      const aCount = weekCounts[aPref] || 0;
      const bCount = weekCounts[bPref] || 0;
      if (aCount !== bCount) return aCount - bCount;
      return prefs.indexOf(aPref) - prefs.indexOf(bPref);
    }
    return a.cost - b.cost;
  });
}

function costSortedPool(recipes, settings, mealType, products, scale, mealHistory, recipeCosts) {
  const pool = rankedPool(recipes, settings, mealType, products, scale, mealHistory, recipeCosts);
  return [...pool].sort((a, b) => a.cost - b.cost || b.prefScore - a.prefScore);
}

export function pickPoolForSlot(
  recipes,
  settings,
  mealType,
  products,
  scale,
  mealHistory,
  recipeCosts,
  recipeMap,
  drawnByType,
  proteins,
  styles,
  totalSlots,
) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const base = rankedPool(recipes, settings, mealType, products, scale, mealHistory, recipeCosts);
  if (settings.optimize !== 'price') return base;

  // Breakfast: cheap appropriate meals; meet protein mix at lunch/dinner.
  if (mealType === 'ontbijt') {
    return fruitSortedPool(base, recipeMap, drawnByType, mealType, mealTypes, settings);
  }

  const weekProteinCounts = countWeekPrefMatches(
    drawnByType,
    recipeMap,
    proteins,
    (r, p) => matchesProteinPref(r, p),
    settings,
  );
  const weekStyleCounts = countWeekPrefMatches(
    drawnByType,
    recipeMap,
    styles,
    (r, p, s) => recipeMatchesStylePref(r, p, s),
    settings,
  );

  let pool = quotaSortedPool(
    base,
    recipeMap,
    settings,
    weekProteinCounts,
    proteins,
    (r, p) => matchesProteinPref(r, p),
    totalSlots,
  );
  if (styles.length > 1) {
    pool = quotaSortedPool(
      pool,
      recipeMap,
      settings,
      weekStyleCounts,
      styles,
      (r, p, s) => recipeMatchesStylePref(r, p, s),
      totalSlots,
    );
  }
  return fruitSortedPool(pool, recipeMap, drawnByType, mealType, mealTypes, settings);
}

function recipeMatchesStylePref(recipe, pref, settings) {
  return matchesStylePref(recipe, pref, settings);
}

function countRecipeIds(drawnByType) {
  const counts = {};
  for (const ids of Object.values(drawnByType)) {
    for (const id of ids || []) {
      if (!id) continue;
      counts[id] = (counts[id] || 0) + 1;
    }
  }
  return counts;
}

function countInMealType(drawnByType, mealType, id) {
  return (drawnByType[mealType] || []).filter((x) => x === id).length;
}

function exceedsMaxRepeatsInType(drawnByType, mealType, maxRepeats) {
  const counts = {};
  for (const id of drawnByType[mealType] || []) {
    if (!id) continue;
    counts[id] = (counts[id] || 0) + 1;
    if (counts[id] > maxRepeats) return true;
  }
  return false;
}

function repeatPenalty(drawnByType) {
  let penalty = 0;
  for (const count of Object.values(countRecipeIds(drawnByType))) {
    if (count > 1) penalty += (count - 1) * REPEAT_PENALTY_EUR;
  }
  return penalty;
}

function exceedsMaxRepeats(drawnByType, maxRepeats = MAX_REPEATS_PER_WEEK) {
  return Object.keys(drawnByType).some((type) => exceedsMaxRepeatsInType(drawnByType, type, maxRepeats));
}

function quotaMinPerPref(numPrefs, totalSlots) {
  if (numPrefs <= 0) return 0;
  if (numPrefs === 1) return Math.max(3, Math.floor(totalSlots * 0.35));
  return Math.max(3, Math.floor(totalSlots / (numPrefs * 3)));
}

function fruitSlotsInPlan(mealTypes) {
  let slots = 0;
  if (mealTypes.includes('ontbijt')) slots += 7;
  if (mealTypes.includes('lunch')) slots += 7;
  return slots;
}

function minFruitMeals(mealTypes) {
  const slots = fruitSlotsInPlan(mealTypes);
  if (!slots) return 0;
  return Math.max(4, Math.ceil(slots * 0.45));
}

function countFruitMeals(drawnByType, recipeMap) {
  let count = 0;
  for (const type of ['ontbijt', 'lunch']) {
    for (const id of drawnByType[type] || []) {
      const recipe = recipeMap[id];
      if (recipe && recipeHasFruit(recipe)) count++;
    }
  }
  return count;
}

function countLunchFruitMeals(drawnByType, recipeMap) {
  return (drawnByType.lunch || []).filter((id) => {
    const recipe = recipeMap[id];
    return recipe && recipeHasFruit(recipe);
  }).length;
}

function minLunchFruitMeals(mealTypes) {
  return mealTypes.includes('lunch') ? 2 : 0;
}

function fruitQuotaMet(drawnByType, recipeMap, mealTypes, settings) {
  if (!shouldBoostFruit(settings)) return true;
  const min = minFruitMeals(mealTypes);
  if (!min) return true;
  if (countFruitMeals(drawnByType, recipeMap) < min) return false;
  return countLunchFruitMeals(drawnByType, recipeMap) >= minLunchFruitMeals(mealTypes);
}

function shouldBoostFruit(settings) {
  if (settings.optimize !== 'price') return false;
  const prefs = settings.prefs || [];
  if (prefs.includes('gevarieerd') && prefs.filter((p) => p !== 'gevarieerd').length === 0) return true;
  if (prefs.includes('gevarieerd')) return false;
  const { proteins } = getActivePrefGroups(settings);
  if (proteins.length === 1) return false;
  return true;
}

function fruitSortedPool(pool, recipeMap, drawnByType, mealType, mealTypes, settings) {
  if (mealType !== 'ontbijt' && mealType !== 'lunch') return pool;
  if (!shouldBoostFruit(settings)) return [...pool].sort((a, b) => a.cost - b.cost);
  const min = minFruitMeals(mealTypes);
  if (!min) return pool;

  const weekFruit = countFruitMeals(drawnByType, recipeMap);
  const lunchFruit = countLunchFruitMeals(drawnByType, recipeMap);
  const needsFruit =
    weekFruit < min ||
    (mealType === 'lunch' && lunchFruit < minLunchFruitMeals(mealTypes));
  if (!needsFruit) return [...pool].sort((a, b) => a.cost - b.cost);

  return [...pool].sort((a, b) => {
    const aFruit = recipeHasFruit(recipeMap[a.id]);
    const bFruit = recipeHasFruit(recipeMap[b.id]);
    if (aFruit !== bFruit) return aFruit ? -1 : 1;
    return a.cost - b.cost;
  });
}

function quotaTargetPerPref(numPrefs, totalSlots) {
  if (numPrefs <= 1) return totalSlots;
  return Math.max(quotaMinPerPref(numPrefs, totalSlots), Math.ceil(totalSlots / numPrefs));
}

function prefQuotaBoost(recipe, pref, weekCounts, minPerPref, targetPerPref, matchFn) {
  if (!matchFn(recipe, pref)) return 0;
  const count = weekCounts[pref] || 0;
  if (count < minPerPref) return 6;
  if (count < targetPerPref) return 3;
  if (count >= targetPerPref) return -4;
  return 0;
}

function computePickScore(
  entry,
  recipe,
  settings,
  weekProteinCounts,
  weekStyleCounts,
  totalSlots,
  mealHistory = [],
) {
  const { proteins, styles } = getActivePrefGroups(settings);
  let score = entry.prefScore;

  if (mealHistory.includes(entry.id)) {
    score -= HISTORY_PENALTY;
  }

  if (proteins.length >= 1) {
    const minP = quotaMinPerPref(proteins.length, totalSlots);
    const targetP = quotaTargetPerPref(proteins.length, totalSlots);
    for (const pref of proteins) {
      if (matchesProteinPref(recipe, pref)) {
        score += prefQuotaBoost(recipe, pref, weekProteinCounts, minP, targetP, matchesProteinPref);
        break;
      }
    }
  }

  if ((settings.prefs || []).includes('vlees') && isChickenRecipe(recipe)) {
    score += CHICKEN_SCORE_BOOST;
  }

  if (styles.length > 1) {
    const minS = quotaMinPerPref(styles.length, totalSlots);
    const targetS = quotaTargetPerPref(styles.length, totalSlots);
    for (const pref of styles) {
      if (recipeMatchesStylePref(recipe, pref, settings)) {
        score += prefQuotaBoost(recipe, pref, weekStyleCounts, minS, targetS, (r, p) =>
          recipeMatchesStylePref(r, p, settings),
        );
        break;
      }
    }
  }

  score += (Math.random() - 0.5) * 1;
  return score;
}

function comparePoolEntries(a, b, optimize, settings) {
  const weighted = hasFilteringPrefs(settings);
  const prefA = weighted ? a.prefScore * PREF_SCORE_MULTIPLIER : a.prefScore;
  const prefB = weighted ? b.prefScore * PREF_SCORE_MULTIPLIER : b.prefScore;
  if (prefA !== prefB) return prefB - prefA;

  if (optimize === 'speed') {
    if (a.time !== b.time) return a.time - b.time;
    return a.cost - b.cost;
  }
  if (optimize === 'taste') {
    if (a.tasteScore !== b.tasteScore) return b.tasteScore - a.tasteScore;
    if (a.fresh !== b.fresh) return a.fresh ? -1 : 1;
    return b.cost - a.cost;
  }
  // Price mode: cost before goedkoop tag (tagged meals can still be expensive per serving).
  if (a.cost !== b.cost) return a.cost - b.cost;
  if (a.goedkoop !== b.goedkoop) return a.goedkoop ? -1 : 1;
  if (a.fresh !== b.fresh) return a.fresh ? -1 : 1;
  return 0;
}

export function getEstimatedFuel(settings) {
  return calcFuelCost(
    settings.dist,
    settings.fuel,
    settings.fuelPricePerLiter,
    settings.fuelConsumption,
  );
}

export function getGroceryBudget(settings) {
  return Math.max(0, (+settings.budget || 100) - getEstimatedFuel(settings));
}

export function getBudgetCap(settings) {
  const grocery = getGroceryBudget(settings);
  const buffer = settings.optimize === 'taste' ? 1.05 : 1.0;
  return +(grocery * buffer).toFixed(2);
}

export function getPerSlotCeiling(settings) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const slots = mealTypes.length * 7;
  return getGroceryBudget(settings) / slots;
}

export function getMealTypeCeiling(settings, mealType) {
  const grocery = getGroceryBudget(settings);
  const share = MEAL_TYPE_BUDGET_SHARE[mealType] ?? 1 / 3;
  return (grocery * share) / 7;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function recipeCost(recipe, products, scale, recipeCosts) {
  if (recipeCosts?.[recipe.id] != null) {
    return recipeCosts[recipe.id] * scale;
  }
  return calcMealCost(recipe, products, scale).totalPrice;
}

function tasteScore(recipe) {
  return recipe.tags.filter((t) => TASTE_TAGS.includes(t)).length;
}

function ensureProteinOptionsInPool(pool, settings, recipeMap, filtered, minPerProtein = 3) {
  const { proteins } = getActivePrefGroups(settings);
  if (!proteins.length) return filtered;

  const byId = new Set(filtered.map((p) => p.id));
  const augmented = [...filtered];

  for (const pref of proteins) {
    const have = augmented.filter((p) => matchesProteinPref(recipeMap[p.id], pref)).length;
    if (have >= minPerProtein) continue;
    const extras = pool
      .filter((p) => matchesProteinPref(recipeMap[p.id], pref) && !byId.has(p.id))
      .sort((a, b) => a.cost - b.cost)
      .slice(0, minPerProtein - have);
    for (const e of extras) {
      augmented.push(e);
      byId.add(e.id);
    }
  }
  return augmented;
}

function filterByBudgetTier(pool, settings, mealType, products, scale, recipeCosts, recipeMap) {
  const optimize = settings.optimize || 'price';
  if (optimize !== 'price') return pool;

  const ceiling = getMealTypeCeiling(settings, mealType);

  for (const factor of [1.5, 2.0, 2.5, 3.0, Infinity]) {
    const maxCost = ceiling * factor * scale;
    const filtered = pool.filter((p) => {
      const recipe = recipeMap[p.id];
      return recipe && p.cost <= maxCost;
    });
    const result = ensureProteinOptionsInPool(pool, settings, recipeMap, filtered);
    if (result.length >= 7) return result;
  }
  return pool;
}

export function rankedPool(recipes, settings, mealType, products, scale, mealHistory, recipeCosts) {
  const optimize = settings.optimize || 'price';
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));

  let pool = filterRecipesForMealType(recipes, settings, mealType, products, scale, recipeCosts)
    .map((r) => ({
      id: r.id,
      cost: recipeCost(r, products, scale, recipeCosts),
      time: r.time,
      tasteScore: tasteScore(r),
      prefScore: prefScore(r, settings),
      goedkoop: r.tags.includes('goedkoop'),
      fresh: !mealHistory.includes(r.id),
    }));

  if (optimize === 'speed') {
    pool = pool.filter((p) => (recipeMap[p.id]?.time ?? 99) <= 30 || pool.length < 7);
    if (pool.length < 7) {
      pool = filterRecipesForMealType(recipes, settings, mealType, products, scale, recipeCosts)
        .map((r) => ({
          id: r.id,
          cost: recipeCost(r, products, scale, recipeCosts),
          time: r.time,
          tasteScore: tasteScore(r),
          prefScore: prefScore(r, settings),
          goedkoop: r.tags.includes('goedkoop'),
          fresh: !mealHistory.includes(r.id),
        }));
    }
  }

  pool = filterByBudgetTier(pool, settings, mealType, products, scale, recipeCosts, recipeMap);
  pool.sort((a, b) => comparePoolEntries(a, b, optimize, settings));
  return pool;
}

function drawTierSize(settings) {
  const optimize = settings.optimize || 'price';
  if (optimize === 'price') return 35;
  if (optimize === 'speed') return 10;
  return 14;
}

export function shopTotalForDraws(
  drawnByType,
  recipes,
  products,
  settings,
  pantryChecked = [],
  portionOverrides = {},
) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const defaultScale = getScale(settings);
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));
  const groceryMeals = [];

  for (const type of ['ontbijt', 'lunch', 'avondmaal']) {
    if (!mealTypes.includes(type)) continue;
    const ids = drawnByType[type] || [];
    ids.forEach((id, di) => {
      const recipe = recipeMap[id];
      if (!recipe) return;
      const sk = slotKey(type, di);
      const scale = getSlotScale(settings, portionOverrides, sk);
      const { ingredients } = calcMealCost(recipe, products, scale);
      groceryMeals.push({ type, ingredients, scale });
    });
  }

  const shoppingList = aggregateShopping(groceryMeals, products, defaultScale);
  return shoppingTotal(shoppingList, pantryChecked);
}

const MEAL_TYPE_ORDER = ['ontbijt', 'lunch', 'avondmaal'];

function cloneDraws(drawnByType) {
  return Object.fromEntries(
    Object.entries(drawnByType).map(([type, ids]) => [type, [...ids]]),
  );
}

export function hasSameDayDuplicate(drawnByType, mealTypes) {
  for (let di = 0; di < 7; di++) {
    const ids = mealTypes
      .map((type) => drawnByType[type]?.[di])
      .filter(Boolean);
    if (new Set(ids).size !== ids.length) return true;
  }
  return false;
}

function isSlotProtected(type, di, slotConstraints) {
  const key = slotKey(type, di);
  const { lockedSlots = [], deletedSlots = [] } = slotConstraints || {};
  return lockedSlots.includes(key) || deletedSlots.includes(key);
}

export function ensureDayVariety(
  drawnByType,
  recipes,
  products,
  settings,
  recipeCosts,
  slotConstraints = {},
) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const scale = getScale(settings);
  const next = cloneDraws(drawnByType);
  const orderedTypes = MEAL_TYPE_ORDER.filter((type) => mealTypes.includes(type));
  const { lockedSlots = [] } = slotConstraints;
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));

  const slotOk = (type, recipe) => {
    if (!recipe) return false;
    if (type === 'ontbijt') return isOntbijtAppropriate(recipe, settings);
    if (type === 'lunch') return isLunchAppropriate(recipe);
    return true;
  };

  for (let di = 0; di < 7; di++) {
    for (const type of orderedTypes) {
      const key = slotKey(type, di);
      if (lockedSlots.includes(key)) continue;

      const currentId = next[type]?.[di];
      if (!currentId) continue;

      const othersOnDay = orderedTypes
        .filter((t) => t !== type)
        .map((t) => next[t]?.[di])
        .filter(Boolean);

      if (!othersOnDay.includes(currentId)) continue;

      const usedOnDay = new Set(orderedTypes.map((t) => next[t]?.[di]).filter(Boolean));
      const usedInWeek = new Set(next[type] || []);
      const pool =
        settings.optimize === 'price'
          ? costSortedPool(recipes, settings, type, products, scale, [], recipeCosts)
          : rankedPool(recipes, settings, type, products, scale, [], recipeCosts);

      const fits = (p) =>
        slotOk(type, recipeMap[p.id]) && !usedOnDay.has(p.id) && !usedInWeek.has(p.id);
      const fitsDay = (p) => slotOk(type, recipeMap[p.id]) && !usedOnDay.has(p.id);

      const replacement = pool.find(fits) || pool.find(fitsDay);

      if (replacement) next[type][di] = replacement.id;
    }
  }

  return next;
}

export function hasConsecutiveDuplicate(drawnByType, mealTypes) {
  for (const type of mealTypes) {
    const ids = drawnByType[type] || [];
    for (let i = 1; i < ids.length; i++) {
      if (ids[i] && ids[i] === ids[i - 1]) return true;
    }
  }
  return false;
}

export function ensureConsecutiveVariety(
  drawnByType,
  recipes,
  products,
  settings,
  recipeCosts,
  slotConstraints = {},
  mealHistory = [],
  pantryChecked = [],
) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const scale = getScale(settings);
  const next = cloneDraws(drawnByType);
  const { lockedSlots = [], portionOverrides = {} } = slotConstraints;
  const cap = getBudgetCap(settings);
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));
  const orderedTypes = MEAL_TYPE_ORDER.filter((type) => mealTypes.includes(type));
  const maxRepeats = getMaxRepeats(settings);

  const shopOnly = (plan) =>
    shopTotalForDraws(plan, recipes, products, settings, pantryChecked, portionOverrides);

  const slotOk = (type, recipe) => {
    if (!recipe) return false;
    if (type === 'ontbijt') return isOntbijtAppropriate(recipe, settings);
    if (type === 'lunch') return isLunchAppropriate(recipe);
    return true;
  };

  for (let attempt = 0; attempt < 50; attempt++) {
    let changed = false;
    for (const type of orderedTypes) {
      const ids = next[type] || [];
      for (let di = 1; di < 7; di++) {
        const key = slotKey(type, di);
        if (lockedSlots.includes(key)) continue;
        if (!ids[di] || ids[di] !== ids[di - 1]) continue;

        const usedOnDay = new Set(orderedTypes.map((t) => next[t]?.[di]).filter(Boolean));
        usedOnDay.delete(ids[di]);
        const yesterdayId = ids[di - 1];
        const pool = rankedPool(recipes, settings, type, products, scale, mealHistory, recipeCosts);

        for (const alt of pool) {
          if (alt.id === ids[di] || alt.id === yesterdayId) continue;
          if (usedOnDay.has(alt.id)) continue;
          if (!slotOk(type, recipeMap[alt.id])) continue;

          const trial = cloneDraws(next);
          trial[type][di] = alt.id;
          if (hasSameDayDuplicate(trial, mealTypes)) continue;
          if (exceedsMaxRepeats(trial, maxRepeats)) continue;
          if (shopOnly(trial) > cap) continue;
          if (!canSubstituteRecipe(recipeMap[ids[di]], recipeMap[alt.id], settings, type)) continue;

          next[type][di] = alt.id;
          changed = true;
          break;
        }
      }
    }
    if (!changed) break;
  }

  return next;
}

function distinctInType(drawnByType, mealType) {
  return new Set((drawnByType[mealType] || []).filter(Boolean)).size;
}

export function ensureSlotDistinctness(
  drawnByType,
  recipes,
  products,
  settings,
  recipeCosts,
  slotConstraints = {},
  mealHistory = [],
  pantryChecked = [],
) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const scale = getScale(settings);
  const next = cloneDraws(drawnByType);
  const { lockedSlots = [], portionOverrides = {} } = slotConstraints;
  const cap = getBudgetCap(settings);
  const maxRepeats = getMaxRepeats(settings);
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));

  const shopOnly = (plan) =>
    shopTotalForDraws(plan, recipes, products, settings, pantryChecked, portionOverrides);

  for (const type of mealTypes) {
    const poolSize = filterRecipesForMealType(recipes, settings, type, products, scale, recipeCosts).length;
    const target = Math.min(7, poolSize);
    if (target < 2) continue;

    for (let attempt = 0; attempt < 60 && distinctInType(next, type) < target; attempt++) {
      const counts = {};
      for (const id of next[type] || []) {
        if (!id) continue;
        counts[id] = (counts[id] || 0) + 1;
      }
      const repeatId = Object.entries(counts).find(([, c]) => c > 1)?.[0];
      if (!repeatId) break;

      const used = new Set(next[type] || []);
      const pool = rankedPool(recipes, settings, type, products, scale, mealHistory, recipeCosts);
      let swapped = false;

      for (let di = 0; di < 7; di++) {
        if (next[type][di] !== repeatId) continue;
        const key = slotKey(type, di);
        if (lockedSlots.includes(key)) continue;

        for (const alt of pool) {
          if (used.has(alt.id)) continue;
          const altRecipe = recipeMap[alt.id];
          if (!canSubstituteRecipe(recipeMap[repeatId], altRecipe, settings, type)) continue;

          const trial = cloneDraws(next);
          trial[type][di] = alt.id;
          if (hasSameDayDuplicate(trial, mealTypes)) continue;
          if (hasConsecutiveDuplicate(trial, mealTypes)) continue;
          if (exceedsMaxRepeats(trial, maxRepeats)) continue;
          if (shopOnly(trial) > cap) continue;

          next[type][di] = alt.id;
          swapped = true;
          break;
        }
        if (swapped) break;
      }
      if (!swapped) break;
    }
  }

  return next;
}

function proteinQuotaMet(drawnByType, settings, recipeMap) {
  const { proteins } = getActivePrefGroups(settings);
  if (!proteins.length) return true;
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const prefs = settings.prefs || [];
  const exclusiveVlees =
    proteins.length === 1 && proteins[0] === 'vlees' && !(prefs.includes('gevarieerd') && prefs.length === 1);

  if (exclusiveVlees) {
    const mainTypes = ['lunch', 'avondmaal'].filter((t) => mealTypes.includes(t));
    const mainSlots = mainTypes.length * 7;
    const minMain = Math.max(5, Math.floor(mainSlots * 0.5));
    let count = 0;
    for (const type of mainTypes) {
      for (const id of drawnByType[type] || []) {
        const recipe = recipeMap[id];
        if (recipe && matchesProteinPref(recipe, 'vlees')) count++;
      }
    }
    return count >= minMain;
  }

  const totalSlots = mealTypes.length * 7;
  const minPer = quotaMinPerPref(proteins.length, totalSlots);
  const counts = countWeekPrefMatches(
    drawnByType,
    recipeMap,
    proteins,
    (r, p) => matchesProteinPref(r, p),
    settings,
  );
  return proteins.every((p) => (counts[p] || 0) >= minPer);
}

function countWeekPrefMatches(drawnByType, recipeMap, prefs, matchFn, settings) {
  const counts = Object.fromEntries(prefs.map((p) => [p, 0]));
  for (const ids of Object.values(drawnByType)) {
    for (const id of ids || []) {
      const recipe = recipeMap[id];
      if (!recipe) continue;
      for (const pref of prefs) {
        if (matchFn(recipe, pref, settings)) counts[pref]++;
      }
    }
  }
  return counts;
}

function pickFromCostTied(
  list,
  recipeMap,
  settings,
  usedToday,
  wouldExceedRepeats,
  premiumsOk,
  yesterdayId,
  usedInTypeWeek,
) {
  const eligible = list.filter((p) => {
    if (usedToday.has(p.id) || wouldExceedRepeats(p.id)) return false;
    if (yesterdayId && p.id === yesterdayId) return false;
    const recipe = recipeMap[p.id];
    return premiumsOk(recipe, p.cost);
  });
  if (!eligible.length) return null;
  const minCost = eligible[0].cost;
  const tied = eligible.filter((p) => Math.abs(p.cost - minCost) < 0.02);
  const fresh = tied.filter((p) => !usedInTypeWeek.has(p.id));
  return shuffle(fresh.length ? fresh : tied)[0];
}

function pickSlotRecipe({
  type,
  di,
  drawPool,
  pool,
  tier,
  scored,
  drawnByType,
  recipeMap,
  settings,
  mealTypes,
  products,
  scale,
  recipeCosts,
  usedToday,
  usedInTypeWeek,
  mealHistory,
  totalSlots,
  weekProteinCounts,
  weekStyleCounts,
}) {
  const yesterdayId = di > 0 ? drawnByType[type]?.[di - 1] : null;
  const maxRepeats = getMaxRepeats(settings);
  const wouldExceedRepeats = (id) => countInMealType(drawnByType, type, id) >= maxRepeats;

  const premiumsOk = (recipe, cost) => {
    const premiums =
      premiumCountOnDay(drawnByType, mealTypes, di, recipeMap, products, scale, recipeCosts, settings) +
      (isPremiumMeal(recipe, cost, settings, type) ? 1 : 0);
    return premiums <= 1;
  };

  const passesHardRules = (p) => {
    if (usedToday.has(p.id) || wouldExceedRepeats(p.id)) return false;
    if (yesterdayId && p.id === yesterdayId) return false;
    const recipe = recipeMap[p.id];
    return recipe && premiumsOk(recipe, p.cost);
  };

  const varietyScore = (p) => {
    const recipe = recipeMap[p.id];
    let score = computePickScore(
      p,
      recipe,
      settings,
      weekProteinCounts,
      weekStyleCounts,
      totalSlots,
      mealHistory,
    );
    const inTypeCount = (drawnByType[type] || []).filter((x) => x === p.id).length;
    if (inTypeCount >= 1) score -= SLOT_WEEK_PENALTY;
    if (yesterdayId && p.id === yesterdayId) score -= CONSECUTIVE_PENALTY;
    if (isPremiumMeal(recipe, p.cost, settings, type)) {
      const premiums = premiumCountOnDay(
        drawnByType,
        mealTypes,
        di,
        recipeMap,
        products,
        scale,
        recipeCosts,
        settings,
      );
      if (premiums >= 1) score -= 8;
    }
    return score;
  };

  if (settings.optimize === 'price') {
    const combined = [...drawPool, ...pool.filter((p) => !drawPool.some((d) => d.id === p.id))];
    const unusedEligible = combined.filter((p) => passesHardRules(p) && !usedInTypeWeek.has(p.id));
    if (unusedEligible.length) {
      const pick =
        pickFromCostTied(
          unusedEligible,
          recipeMap,
          settings,
          usedToday,
          wouldExceedRepeats,
          premiumsOk,
          yesterdayId,
          usedInTypeWeek,
        ) || shuffle(unusedEligible)[0];
      if (pick) return pick;
    }

    const pick =
      pickFromCostTied(
        drawPool,
        recipeMap,
        settings,
        usedToday,
        wouldExceedRepeats,
        premiumsOk,
        yesterdayId,
        usedInTypeWeek,
      ) ||
      pickFromCostTied(
        pool,
        recipeMap,
        settings,
        usedToday,
        wouldExceedRepeats,
        premiumsOk,
        yesterdayId,
        usedInTypeWeek,
      );
    if (pick) return pick;

    const fallback = [...drawPool, ...pool].filter(passesHardRules);
    if (fallback.length) {
      const relaxed = fallback.filter((p) => !usedInTypeWeek.has(p.id));
      return shuffle(relaxed.length ? relaxed : fallback)[0];
    }
    return (
      drawPool.find((p) => !usedToday.has(p.id) && p.id !== yesterdayId) ||
      pool.find((p) => !usedToday.has(p.id) && p.id !== yesterdayId) ||
      drawPool[0] ||
      pool[0]
    );
  }

  const scoredWithVariety = scored.map((p) => ({ ...p, pickScore: varietyScore(p) }));
  const maxPick = scoredWithVariety.reduce((m, p) => Math.max(m, p.pickScore), -Infinity);
  const preferred = scoredWithVariety.filter((p) => p.pickScore === maxPick);
  const candidatePool = preferred.length ? preferred : tier;

  return (
    shuffle(candidatePool).find(
      (p) => !usedToday.has(p.id) && !usedInTypeWeek.has(p.id) && !wouldExceedRepeats(p.id) && p.id !== yesterdayId,
    ) ||
    shuffle(candidatePool).find(
      (p) => !usedToday.has(p.id) && !wouldExceedRepeats(p.id) && p.id !== yesterdayId,
    ) ||
    shuffle(candidatePool).find((p) => !usedToday.has(p.id) && !usedInTypeWeek.has(p.id)) ||
    pool.find((p) => !usedToday.has(p.id) && !usedInTypeWeek.has(p.id)) ||
    pool.find((p) => !usedToday.has(p.id)) ||
    pool[0]
  );
}

export function pickCoordinatedBudgetDraw(
  recipes,
  settings,
  products,
  scale,
  mealHistory,
  recipeCosts,
  options = {},
) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const drawnByType = Object.fromEntries(mealTypes.map((type) => [type, []]));
  const orderedTypes = MEAL_TYPE_ORDER.filter((type) => mealTypes.includes(type));
  const tierSize = drawTierSize(settings);
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));
  const totalSlots = mealTypes.length * 7;
  const { proteins, styles } = getActivePrefGroups(settings);
  const excludePlanIds = new Set(options.excludePlanIds || []);
  const penalizedHistory = [...mealHistory, ...(options.excludePlanIds || [])];

  for (let di = 0; di < 7; di++) {
    const usedToday = new Set();

    for (const type of orderedTypes) {
      const usedInTypeWeek = new Set(drawnByType[type]);
      const pool = pickPoolForSlot(
        recipes,
        settings,
        type,
        products,
        scale,
        penalizedHistory,
        recipeCosts,
        recipeMap,
        drawnByType,
        proteins,
        styles,
        totalSlots,
      );
      const freshPool = pool.filter((p) => !excludePlanIds.has(p.id));
      const drawPool = freshPool.length >= 3 ? freshPool : pool;
      const tier = drawPool.slice(0, Math.min(drawPool.length, tierSize));

      const weekProteinCounts = countWeekPrefMatches(
        drawnByType,
        recipeMap,
        proteins,
        (r, p) => matchesProteinPref(r, p),
        settings,
      );
      const weekStyleCounts = countWeekPrefMatches(
        drawnByType,
        recipeMap,
        styles,
        (r, p, s) => recipeMatchesStylePref(r, p, s),
        settings,
      );

      const scored = tier.map((p) => {
        const recipe = recipeMap[p.id];
        let pickScore = computePickScore(
          p,
          recipe,
          settings,
          weekProteinCounts,
          weekStyleCounts,
          totalSlots,
          penalizedHistory,
        );
        const inTypeCount = (drawnByType[type] || []).filter((x) => x === p.id).length;
        if (inTypeCount >= 1) pickScore -= SLOT_WEEK_PENALTY;
        const yesterdayId = di > 0 ? drawnByType[type]?.[di - 1] : null;
        if (yesterdayId && p.id === yesterdayId) pickScore -= CONSECUTIVE_PENALTY;
        if (isPremiumMeal(recipe, p.cost, settings, type)) {
          const premiums = premiumCountOnDay(
            drawnByType,
            mealTypes,
            di,
            recipeMap,
            products,
            scale,
            recipeCosts,
            settings,
          );
          if (premiums >= 1) pickScore -= 8;
        }
        return { ...p, pickScore };
      });

      const pick = pickSlotRecipe({
        type,
        di,
        drawPool,
        pool,
        tier,
        scored,
        drawnByType,
        recipeMap,
        settings,
        mealTypes,
        products,
        scale,
        recipeCosts,
        usedToday,
        usedInTypeWeek,
        mealHistory: penalizedHistory,
        totalSlots,
        weekProteinCounts,
        weekStyleCounts,
      });

      drawnByType[type].push(pick?.id);
      if (pick) usedToday.add(pick.id);
    }
  }

  return drawnByType;
}

export function pickBudgetInitialDraw(recipes, settings, mealType, products, scale, mealHistory, recipeCosts) {
  const pool = rankedPool(recipes, settings, mealType, products, scale, mealHistory, recipeCosts);
  const tierSize = drawTierSize(settings);
  const tier = pool.slice(0, Math.min(pool.length, tierSize));
  const chosen = [];
  const used = new Set();

  for (const entry of shuffle(tier)) {
    if (chosen.length >= 7) break;
    if (used.has(entry.id)) continue;
    chosen.push(entry.id);
    used.add(entry.id);
  }

  for (const entry of pool) {
    if (chosen.length >= 7) break;
    if (used.has(entry.id)) continue;
    chosen.push(entry.id);
    used.add(entry.id);
  }

  while (chosen.length < 7 && pool.length) {
    chosen.push(pool[chosen.length % pool.length].id);
  }

  return chosen;
}

function countChickenInPlan(drawnByType, recipeMap) {
  let count = 0;
  for (const id of Object.values(drawnByType).flat()) {
    if (id && isChickenRecipe(recipeMap[id])) count++;
  }
  return count;
}

function ensureChickenQuota(
  next,
  recipes,
  products,
  settings,
  cap,
  pantryChecked,
  recipeCosts,
  slotConstraints,
  mealHistory,
) {
  if (!(settings.prefs || []).includes('vlees')) return;

  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const scale = getScale(settings);
  const { portionOverrides = {} } = slotConstraints;
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));
  const maxRepeats = getMaxRepeats(settings);
  const minChicken = 2;
  const mainTypes = ['avondmaal', 'lunch'].filter((t) => mealTypes.includes(t));

  const shopOnly = (plan) =>
    shopTotalForDraws(plan, recipes, products, settings, pantryChecked, portionOverrides);

  for (let attempt = 0; attempt < 100; attempt++) {
    if (countChickenInPlan(next, recipeMap) >= minChicken) break;

    const currentShop = shopOnly(next);
    let best = null;

    for (const type of mainTypes) {
      const ids = next[type] || [];
      for (let di = 0; di < ids.length; di++) {
        if (isSlotProtected(type, di, slotConstraints)) continue;
        const currentId = ids[di];
        if (!currentId || isChickenRecipe(recipeMap[currentId])) continue;

        const pool = rankedPool(recipes, settings, type, products, scale, mealHistory, recipeCosts).filter(
          (alt) => isChickenRecipe(recipeMap[alt.id]),
        );

        for (const alt of pool) {
          const altRecipe = recipeMap[alt.id];
          if (!canSubstituteRecipe(recipeMap[currentId], altRecipe, settings, type)) continue;

          const trial = Object.fromEntries(
            Object.entries(next).map(([t, list]) => [t, [...list]]),
          );
          trial[type][di] = alt.id;
          if (hasSameDayDuplicate(trial, mealTypes)) continue;
          if (hasConsecutiveDuplicate(trial, mealTypes)) continue;
          if (countInMealType(trial, type, alt.id) > maxRepeats) continue;
          if (!proteinQuotaMet(trial, settings, recipeMap)) continue;

          const trialShop = shopOnly(trial);
          if (trialShop > cap) continue;

          const addsChicken = !isChickenRecipe(recipeMap[currentId]);
          if (!addsChicken) continue;
          if (!best || trialShop < best.shop) {
            best = { type, di, id: alt.id, shop: trialShop };
          }
        }
      }
    }

    if (!best) break;
    next[best.type][best.di] = best.id;
  }
}

function upgradePlanScore(trial, recipeMap, settings, currentCounts) {
  let score = 0;
  const ids = Object.values(trial).flat().filter(Boolean);
  const unique = new Set(ids).size;
  score += unique * 2;

  for (const id of ids) {
    const recipe = recipeMap[id];
    if (!recipe) continue;
    if ((settings.prefs || []).includes('vlees') && isChickenRecipe(recipe)) score += 6;
    if (matchesProteinPref(recipe, 'vlees')) score += 1;
    if (!(currentCounts[id] || 0)) score += 2;
  }
  return score;
}

function upgradePlanWithHeadroom(
  next,
  recipes,
  products,
  settings,
  cap,
  pantryChecked,
  recipeCosts,
  slotConstraints,
  mealHistory,
) {
  if (settings.optimize !== 'price') return;

  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const scale = getScale(settings);
  const { portionOverrides = {} } = slotConstraints;
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));
  const maxRepeats = getMaxRepeats(settings);

  const shopOnly = (plan) =>
    shopTotalForDraws(plan, recipes, products, settings, pantryChecked, portionOverrides);

  const slotOk = (type, recipe) => {
    if (!recipe) return false;
    if (type === 'ontbijt') return isOntbijtAppropriate(recipe, settings);
    if (type === 'lunch') return isLunchAppropriate(recipe);
    return true;
  };

  const upgradeTypes = ['avondmaal', 'lunch', 'ontbijt'].filter((t) => mealTypes.includes(t));

  for (let attempt = 0; attempt < 200; attempt++) {
    const currentShop = shopOnly(next);
    if (cap - currentShop < HEADROOM_UPGRADE_THRESHOLD) break;

    const currentCounts = countRecipeIds(next);
    let best = null;

    for (const type of upgradeTypes) {
      const ids = next[type] || [];
      for (let di = 0; di < ids.length; di++) {
        if (isSlotProtected(type, di, slotConstraints)) continue;
        const currentId = ids[di];
        if (!currentId) continue;
        const currentRecipe = recipeMap[currentId];
        const currentCost = recipeCost(currentRecipe, products, scale, recipeCosts);

        const pool = rankedPool(recipes, settings, type, products, scale, mealHistory, recipeCosts)
          .filter((alt) => alt.id !== currentId && alt.cost > currentCost)
          .sort((a, b) => b.cost - a.cost || b.prefScore - a.prefScore);

        for (const alt of pool) {
          const altRecipe = recipeMap[alt.id];
          if (!slotOk(type, altRecipe)) continue;
          if (!canSubstituteRecipe(currentRecipe, altRecipe, settings, type)) continue;

          const trial = Object.fromEntries(
            Object.entries(next).map(([t, list]) => [t, [...list]]),
          );
          trial[type][di] = alt.id;
          if (hasSameDayDuplicate(trial, mealTypes)) continue;

          if (countInMealType(trial, type, alt.id) > maxRepeats) continue;

          const premiums = premiumCountOnDay(
            trial,
            mealTypes,
            di,
            recipeMap,
            products,
            scale,
            recipeCosts,
            settings,
          );
          if (premiums > 1) continue;
          if (!proteinQuotaMet(trial, settings, recipeMap)) continue;
          if (!fruitQuotaMet(trial, recipeMap, mealTypes, settings)) continue;

          const trialShop = shopOnly(trial);
          if (trialShop > cap) continue;

          const score = upgradePlanScore(trial, recipeMap, settings, currentCounts);
          if (!best || score > best.score || (score === best.score && trialShop > best.shop)) {
            best = { type, di, id: alt.id, shop: trialShop, score };
          }
        }
      }
    }

    if (!best) break;
    next[best.type][best.di] = best.id;
  }
}

export function fitPlanToBudget(
  drawnByType,
  recipes,
  products,
  settings,
  pantryChecked = [],
  recipeCosts,
  slotConstraints = {},
  mealHistory = [],
) {
  const cap = getBudgetCap(settings);
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const scale = getScale(settings);
  const { portionOverrides = {} } = slotConstraints;
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));
  let next = Object.fromEntries(
    Object.entries(drawnByType).map(([type, ids]) => [type, [...ids]]),
  );

  const shopOnly = (plan) =>
    shopTotalForDraws(plan, recipes, products, settings, pantryChecked, portionOverrides);

  const planScore = (plan) => shopOnly(plan) + repeatPenalty(plan);

  const maxRepeats = getMaxRepeats(settings);
  let shopTotal = shopOnly(next);

  // Phase 1: bring shop total under cap (cost-first swaps).
  for (let attempt = 0; attempt < 400 && shopOnly(next) > cap; attempt++) {
    const currentShop = shopOnly(next);
    let best = null;

    for (const type of mealTypes) {
      const ids = next[type] || [];
      for (let di = 0; di < ids.length; di++) {
        if (isSlotProtected(type, di, slotConstraints)) continue;
        const currentId = ids[di];
        if (!currentId) continue;

        const pool = costSortedPool(recipes, settings, type, products, scale, mealHistory, recipeCosts);
        const currentRecipe = recipeMap[currentId];

        for (const alt of pool) {
          if (alt.id === currentId) continue;
          const altRecipe = recipeMap[alt.id];
          if (!canSubstituteRecipe(currentRecipe, altRecipe, settings, type)) continue;

          const trial = Object.fromEntries(
            Object.entries(next).map(([t, list]) => [t, [...list]]),
          );
          trial[type][di] = alt.id;
          if (hasSameDayDuplicate(trial, mealTypes)) continue;

          if (countInMealType(trial, type, alt.id) > maxRepeats) continue;

          const premiums = premiumCountOnDay(
            trial,
            mealTypes,
            di,
            recipeMap,
            products,
            scale,
            recipeCosts,
            settings,
          );
          if (premiums > 1) continue;
          if (!proteinQuotaMet(trial, settings, recipeMap)) continue;
          if (!fruitQuotaMet(trial, recipeMap, mealTypes, settings)) continue;

          const trialShop = shopOnly(trial);
          if (trialShop < currentShop && (!best || trialShop < best.shop)) {
            best = { type, di, id: alt.id, shop: trialShop };
          }
        }
      }
    }

    if (!best) break;
    next[best.type][best.di] = best.id;
  }

  upgradePlanWithHeadroom(
    next,
    recipes,
    products,
    settings,
    cap,
    pantryChecked,
    recipeCosts,
    slotConstraints,
    mealHistory,
  );

  ensureChickenQuota(
    next,
    recipes,
    products,
    settings,
    cap,
    pantryChecked,
    recipeCosts,
    slotConstraints,
    mealHistory,
  );

  // Phase 2: reduce repeats while staying at or under cap.
  for (let attempt = 0; attempt < 150; attempt++) {
    shopTotal = shopOnly(next);
    if (shopTotal <= cap && !exceedsMaxRepeats(next, maxRepeats)) {
      return { drawnByType: next, shopTotal, withinCap: true };
    }

    const currentScore = planScore(next);
    let best = null;

    for (const type of mealTypes) {
      const ids = next[type] || [];
      for (let di = 0; di < ids.length; di++) {
        if (isSlotProtected(type, di, slotConstraints)) continue;
        const currentId = ids[di];
        if (!currentId) continue;

        const pool = rankedPool(recipes, settings, type, products, scale, mealHistory, recipeCosts);

        for (const alt of pool) {
          if (alt.id === currentId) continue;
          const currentRecipe = recipeMap[currentId];
          const altRecipe = recipeMap[alt.id];
          if (!canSubstituteRecipe(currentRecipe, altRecipe, settings, type)) continue;

          const trial = Object.fromEntries(
            Object.entries(next).map(([t, list]) => [t, [...list]]),
          );
          trial[type][di] = alt.id;
          if (hasSameDayDuplicate(trial, mealTypes)) continue;
          if (exceedsMaxRepeats(trial, maxRepeats)) continue;
          if (shopOnly(trial) > cap) continue;

          const premiums = premiumCountOnDay(
            trial,
            mealTypes,
            di,
            recipeMap,
            products,
            scale,
            recipeCosts,
            settings,
          );
          if (premiums > 1) continue;
          if (!proteinQuotaMet(trial, settings, recipeMap)) continue;
          if (!fruitQuotaMet(trial, recipeMap, mealTypes, settings)) continue;

          const trialScore = planScore(trial);
          if (trialScore < currentScore && (!best || trialScore < best.score)) {
            best = { type, di, id: alt.id, score: trialScore };
          }
        }
      }
    }

    if (!best) break;
    next[best.type][best.di] = best.id;
  }

  enforceMaxRepeats(
    next,
    recipes,
    products,
    settings,
    cap,
    pantryChecked,
    recipeCosts,
    slotConstraints,
    mealHistory,
  );

  next = ensureConsecutiveVariety(
    next,
    recipes,
    products,
    settings,
    recipeCosts,
    slotConstraints,
    mealHistory,
    pantryChecked,
  );

  next = ensureSlotDistinctness(
    next,
    recipes,
    products,
    settings,
    recipeCosts,
    slotConstraints,
    mealHistory,
    pantryChecked,
  );

  shopTotal = shopOnly(next);
  return { drawnByType: next, shopTotal, withinCap: shopTotal <= cap };
}

function enforceMaxRepeats(
  next,
  recipes,
  products,
  settings,
  cap,
  pantryChecked,
  recipeCosts,
  slotConstraints,
  mealHistory,
) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const scale = getScale(settings);
  const { portionOverrides = {} } = slotConstraints;
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));
  const maxRepeats = getMaxRepeats(settings);

  const shopOnly = (plan) =>
    shopTotalForDraws(plan, recipes, products, settings, pantryChecked, portionOverrides);

  for (let attempt = 0; attempt < 200 && exceedsMaxRepeats(next, maxRepeats); attempt++) {
    let overType = null;
    let overId = null;
    for (const type of mealTypes) {
      const counts = {};
      for (const id of next[type] || []) {
        if (!id) continue;
        counts[id] = (counts[id] || 0) + 1;
        if (counts[id] > maxRepeats) {
          overType = type;
          overId = id;
          break;
        }
      }
      if (overId) break;
    }
    if (!overId || !overType) break;

    let best = null;
    const ids = next[overType] || [];
    for (let di = 0; di < ids.length; di++) {
      if (ids[di] !== overId || isSlotProtected(overType, di, slotConstraints)) continue;

      const pool = rankedPool(recipes, settings, overType, products, scale, mealHistory, recipeCosts);
      for (const alt of pool) {
        if (alt.id === overId) continue;
        const trial = Object.fromEntries(
          Object.entries(next).map(([t, list]) => [t, [...list]]),
        );
        trial[overType][di] = alt.id;
        if (hasSameDayDuplicate(trial, mealTypes)) continue;
        if (exceedsMaxRepeats(trial, maxRepeats)) continue;
        if (shopOnly(trial) > cap) continue;
        if (!proteinQuotaMet(trial, settings, recipeMap)) continue;
        if (!canSubstituteRecipe(recipeMap[overId], recipeMap[alt.id], settings, overType)) continue;

        const trialShop = shopOnly(trial);
        if (!best || trialShop < best.shop) {
          best = { type: overType, di, id: alt.id, shop: trialShop };
        }
      }
    }

    if (!best) break;
    next[best.type][best.di] = best.id;
  }
}

export function finalizeBudgetDraw(
  drawnByType,
  recipes,
  products,
  settings,
  pantryChecked = [],
  recipeCosts,
  slotConstraints = {},
  mealHistory = [],
) {
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const { portionOverrides = {} } = slotConstraints;
  let next = cloneDraws(drawnByType);

  for (let pass = 0; pass < 2; pass++) {
    next = ensureDayVariety(next, recipes, products, settings, recipeCosts, slotConstraints);
    const fitted = fitPlanToBudget(
      next,
      recipes,
      products,
      settings,
      pantryChecked,
      recipeCosts,
      slotConstraints,
      mealHistory,
    );
    next = ensureDayVariety(fitted.drawnByType, recipes, products, settings, recipeCosts, slotConstraints);
    next = ensureConsecutiveVariety(
      next,
      recipes,
      products,
      settings,
      recipeCosts,
      slotConstraints,
      mealHistory,
      pantryChecked,
    );
    next = ensureSlotDistinctness(
      next,
      recipes,
      products,
      settings,
      recipeCosts,
      slotConstraints,
      mealHistory,
      pantryChecked,
    );
    ensureChickenQuota(
      next,
      recipes,
      products,
      settings,
      getBudgetCap(settings),
      pantryChecked,
      recipeCosts,
      slotConstraints,
      mealHistory,
    );
    next = ensureConsecutiveVariety(
      next,
      recipes,
      products,
      settings,
      recipeCosts,
      slotConstraints,
      mealHistory,
      pantryChecked,
    );
    const total = shopTotalForDraws(next, recipes, products, settings, pantryChecked, portionOverrides);
    const cap = getBudgetCap(settings);
    if (
      total <= cap &&
      !hasSameDayDuplicate(next, mealTypes) &&
      !hasConsecutiveDuplicate(next, mealTypes) &&
      !exceedsMaxRepeats(next, getMaxRepeats(settings))
    ) {
      return { drawnByType: next, shopTotal: total, withinCap: true };
    }
  }

  const total = shopTotalForDraws(next, recipes, products, settings, pantryChecked, portionOverrides);
  return {
    drawnByType: next,
    shopTotal: total,
    withinCap: total <= getBudgetCap(settings),
  };
}
