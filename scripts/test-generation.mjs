/**
 * Regression checks for meal generation diversity and preference mixing.
 * Run: node scripts/test-generation.mjs
 */
import recipes from '../public/data/recipes.json' with { type: 'json' };
import products from '../public/data/products.json' with { type: 'json' };
import { pickCoordinatedBudgetDraw, finalizeBudgetDraw, getBudgetCap, shopTotalForDraws, hasConsecutiveDuplicate } from '../src/core/budget.js';
import { matchesProteinPref, isChickenRecipe, filterRecipesForMealType } from '../src/core/deck.js';
import { fillUnlockedSlots } from '../src/core/planner.js';
import { buildRecipeCostIndex } from '../src/core/products.js';

const BASE = {
  adults: 2,
  baby: 0,
  peuter: 0,
  kleuter: 0,
  kind: 0,
  meals: ['ontbijt', 'lunch', 'avondmaal'],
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

const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));

function generateWeek(settings) {
  const draw = pickCoordinatedBudgetDraw(recipes, settings, products, 1, [], null);
  return finalizeBudgetDraw(draw, recipes, products, settings, [], null, {}, []);
}

function allIds(drawnByType) {
  return Object.values(drawnByType).flat().filter(Boolean);
}

function maxRepeats(drawnByType, settings) {
  const limit = settings.optimize === 'price' && Object.values(drawnByType).flat().filter(Boolean).length >= 21 ? 3 : 2;
  let max = 0;
  for (const type of Object.keys(drawnByType)) {
    const counts = {};
    for (const id of drawnByType[type] || []) {
      if (!id) continue;
      counts[id] = (counts[id] || 0) + 1;
      max = Math.max(max, counts[id]);
    }
  }
  return max;
}

function maxRepeatsOk(drawnByType, settings) {
  const limit = settings.optimize === 'price' && Object.values(drawnByType).flat().filter(Boolean).length >= 21 ? 3 : 2;
  for (const type of Object.keys(drawnByType)) {
    const counts = {};
    for (const id of drawnByType[type] || []) {
      if (!id) continue;
      counts[id] = (counts[id] || 0) + 1;
      if (counts[id] > limit) return false;
    }
  }
  return true;
}

function countProtein(drawnByType, pref) {
  return allIds(drawnByType).filter((id) => matchesProteinPref(recipeMap[id], pref)).length;
}

function countStyleTag(drawnByType, tag) {
  return allIds(drawnByType).filter((id) => recipeMap[id]?.tags.includes(tag)).length;
}

function countChicken(drawnByType) {
  return allIds(drawnByType).filter((id) => isChickenRecipe(recipeMap[id])).length;
}

function countVegetarianOnlyAtMainMeals(drawnByType) {
  return ['lunch', 'avondmaal']
    .flatMap((type) => drawnByType[type] || [])
    .filter(
      (id) => recipeMap[id]?.tags.includes('vegetarisch') && !recipeMap[id]?.tags.includes('vlees'),
    ).length;
}

function distinctRecipeCount(drawnByType) {
  return new Set(allIds(drawnByType)).size;
}

function distinctPerSlot(drawnByType, mealType) {
  return new Set((drawnByType[mealType] || []).filter(Boolean)).size;
}

function consecutiveDuplicatesOk(drawnByType, mealTypes) {
  return !hasConsecutiveDuplicate(drawnByType, mealTypes);
}

function poolSizeForSlot(settings, mealType) {
  return filterRecipesForMealType(recipes, settings, mealType, products, 1, null).length;
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed++;
    console.log(`  ✓ ${message}`);
  } else {
    failed++;
    console.error(`  ✗ ${message}`);
  }
}

console.log('Scenario 1: gevarieerd + vlees + gezond + aziatisch — diversity');
{
  const settings = {
    ...BASE,
    prefs: ['gevarieerd', 'vlees', 'gezond', 'aziatisch'],
  };
  const weeks = [];
  for (let i = 0; i < 5; i++) weeks.push(generateWeek(settings));

  const uniqueWeeks = new Set(weeks.map((w) => JSON.stringify(w.drawnByType))).size;
  assert(uniqueWeeks >= 2, `regenerations differ (unique weeks ${uniqueWeeks}/5)`);
  assert(maxRepeatsOk(weeks[0].drawnByType, settings), `max repeats per recipe (got ${maxRepeats(weeks[0].drawnByType, settings)})`);

  const w = weeks[0].drawnByType;
  const vleesCount = countProtein(w, 'vlees');
  assert(vleesCount >= 2, `at least 2 vlees meals (got ${vleesCount})`);
  assert(countStyleTag(w, 'aziatisch') >= 2 || countStyleTag(w, 'gezond') >= 2, 'some gezond or aziatisch meals');
}

console.log('\nScenario 2: vlees + vegetarisch — mixed protein');
{
  const settings = { ...BASE, prefs: ['vlees', 'vegetarisch'] };
  const fin = generateWeek(settings);
  const w = fin.drawnByType;
  const vleesCount = countProtein(w, 'vlees');
  const vegCount = countProtein(w, 'vegetarisch');
  assert(vleesCount >= 3, `at least 3 vlees meals (got ${vleesCount})`);
  assert(vegCount >= 2, `at least 2 vegetarisch meals (got ${vegCount})`);
  assert(maxRepeatsOk(w, settings), `max repeats (got ${maxRepeats(w, settings)})`);
  assert(fin.shopTotal <= 100, `within budget (got ${fin.shopTotal})`);
}

console.log('\nScenario 4: vlees only — budget, breakfast, meat and chicken');
{
  const settings = { ...BASE, prefs: ['vlees'] };
  const fin = generateWeek(settings);
  const cap = getBudgetCap(settings);
  assert(fin.shopTotal <= cap, `within budget (got ${fin.shopTotal}, cap ${cap})`);
  assert(fin.withinCap, 'within grocery cap');
  const w = fin.drawnByType;
  const vleesCount = countProtein(w, 'vlees');
  const chickenCount = countChicken(w);
  assert(vleesCount >= 7, `at least 7 vlees meals (got ${vleesCount})`);
  assert(chickenCount >= 2, `at least 2 chicken meals (got ${chickenCount})`);
  assert(countVegetarianOnlyAtMainMeals(w) === 0, `no vegetarian-only lunch/dinner (got ${countVegetarianOnlyAtMainMeals(w)})`);
  const breakfasts = w.ontbijt.map((id) => recipeMap[id].name);
  assert(!breakfasts.some((n) => /soep|stoof|roerbak|biefstuk/i.test(n)), `no dinner foods at breakfast (${breakfasts.join(', ')})`);
}

console.log('\nScenario 3: inferred vlees tags on chicken recipes');
{
  const chickenTagged = ['r019', 'r020', 'r021', 'r056'];
  for (const id of chickenTagged) {
    assert(recipeMap[id].tags.includes('vlees'), `${id} has vlees tag`);
  }
}

console.log('\nScenario 5: fruit in breakfasts and lunches (gevarieerd)');
{
  const settings = { ...BASE, prefs: ['gevarieerd'] };
  const fin = generateWeek(settings);
  const FRUIT = ['appel', 'bananen', 'peer', 'sinaasappel', 'mandarijn'];
  const fruitMeals = fin.drawnByType;
  let fruitCount = 0;
  let lunchFruit = 0;
  for (const type of ['ontbijt', 'lunch']) {
    for (const id of fruitMeals[type] || []) {
      const r = recipeMap[id];
      if (r?.ingredients?.some((i) => FRUIT.includes(i.productId))) {
        fruitCount++;
        if (type === 'lunch') lunchFruit++;
      }
    }
  }
  assert(fruitCount >= 4, `at least 4 fruit meals (got ${fruitCount})`);
  assert(lunchFruit >= 2, `at least 2 fruit lunches (got ${lunchFruit})`);
  assert(fin.shopTotal <= getBudgetCap(settings), `within budget (got ${fin.shopTotal})`);
}

console.log('\nScenario 6: regenerate unlocked stays within budget');
{
  const settings = { ...BASE, prefs: ['vlees'] };
  const recipeCosts = buildRecipeCostIndex(recipes, products);
  const badIds = {
    ontbijt: Array(7).fill('r084'),
    lunch: Array(7).fill('r032'),
    avondmaal: Array(7).fill('r070'),
  };
  const regen = fillUnlockedSlots({
    recipeIds: badIds,
    recipes,
    products,
    settings,
    mealHistory: [],
    recipeCosts,
    pantryChecked: [],
  });
  const cap = getBudgetCap(settings);
  const shop = shopTotalForDraws(regen.recipeIds, recipes, products, settings, [], {});
  assert(shop <= cap, `regenerate within budget (got ${shop}, cap ${cap})`);
}

console.log('\nScenario 7: vlees only — higher budget uses more headroom');
{
  const low = generateWeek({ ...BASE, prefs: ['vlees'], budget: 100 });
  const high = generateWeek({ ...BASE, prefs: ['vlees'], budget: 150 });
  assert(high.shopTotal > low.shopTotal, `higher budget spends more (low ${low.shopTotal}, high ${high.shopTotal})`);
  assert(countChicken(high.drawnByType) >= 1, 'higher budget plan includes chicken');
  assert(distinctRecipeCount(high.drawnByType) >= distinctRecipeCount(low.drawnByType), 'higher budget has at least as much variety');
}

console.log('\nScenario 8: vlees only — shuffles differ');
{
  const settings = { ...BASE, prefs: ['vlees'] };
  const weeks = [];
  for (let i = 0; i < 5; i++) {
    const draw = pickCoordinatedBudgetDraw(recipes, settings, products, 1, [], null, {
      excludePlanIds: weeks.length ? allIds(weeks[weeks.length - 1].drawnByType) : [],
    });
    weeks.push(finalizeBudgetDraw(draw, recipes, products, settings, [], null, {}, []));
  }
  const allSame = weeks.every((w) => weeksEqual(w.drawnByType, weeks[0].drawnByType));
  assert(!allSame, 'not all 5 shuffles are identical');
}

console.log('\nScenario 9: R6 — no consecutive same dish per meal slot');
{
  const scenarios = [
    { ...BASE, prefs: ['gevarieerd', 'vlees'] },
    { ...BASE, prefs: ['vlees'] },
    {
      ...BASE,
      prefs: ['gevarieerd', 'vlees', 'vis', 'vegetarisch', 'snel', 'gezond', 'pasta', 'comfort', 'aziatisch', 'kindvriendelijk'],
    },
  ];
  for (const settings of scenarios) {
    const mealTypes = settings.meals;
    let failures = 0;
    for (let i = 0; i < 5; i++) {
      const fin = generateWeek(settings);
      if (!consecutiveDuplicatesOk(fin.drawnByType, mealTypes)) failures++;
    }
    assert(failures === 0, `no consecutive dupes for prefs [${settings.prefs.join(', ')}] (failures ${failures}/5)`);
  }
}

console.log('\nScenario 10: distinct recipes per slot when pool allows');
{
  const settings = { ...BASE, prefs: ['vlees'], budget: 150 };
  const fin = generateWeek(settings);
  const w = fin.drawnByType;
  for (const type of settings.meals) {
    const poolSize = poolSizeForSlot(settings, type);
    const distinct = distinctPerSlot(w, type);
    const expected = Math.min(7, poolSize);
    assert(
      distinct >= expected,
      `${type}: at least ${expected} distinct when pool has ${poolSize} (got ${distinct})`,
    );
  }
  assert(consecutiveDuplicatesOk(w, settings.meals), 'no consecutive duplicates in variety check');
}

function weeksEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
