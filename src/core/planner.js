import { filterRecipes, ensureDeck, drawWeek, appendHistory, reshuffleWeek } from './deck.js';
import { getScale, aggregateShopping, calcMealCost, shoppingTotal } from './products.js';
import { rankStores, TIPS } from './stores.js';
import { getWeekOf } from './storage.js';

export const DAYS = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];

const MEAL_LABELS = {
  avondmaal: 'Avondmaal',
  lunch: 'Lunch',
  ontbijt: 'Ontbijt',
};

export function buildWeekPlan({
  recipes,
  products,
  stores,
  settings,
  deck,
  mealHistory,
  recipeIds = null,
  pantryChecked = [],
}) {
  const eligible = filterRecipes(recipes, settings);
  const eligibleIds = eligible.map((r) => r.id);

  let drawnIds;
  let newDeck;
  let newHistory = mealHistory;

  if (recipeIds && recipeIds.length === 7) {
    drawnIds = recipeIds;
    newDeck = deck;
  } else {
    const d = ensureDeck(eligibleIds, deck, mealHistory);
    const result = drawWeek(d, 7);
    drawnIds = result.drawn;
    newDeck = result.remaining;
    newHistory = appendHistory(mealHistory, drawnIds);
  }

  const scale = getScale(settings);
  const mealTypes = settings.meals?.length ? settings.meals : ['avondmaal'];
  const recipeMap = Object.fromEntries(recipes.map((r) => [r.id, r]));

  const meals = [];
  DAYS.forEach((day, di) => {
    const recipe = recipeMap[drawnIds[di]];
    if (!recipe) return;
    mealTypes.forEach((type) => {
      const { ingredients, totalPrice } = calcMealCost(recipe, products, scale);
      meals.push({
        day,
        dayIndex: di,
        type: MEAL_LABELS[type] || 'Avondmaal',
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

  const eveningMeals = meals.filter((m) => m.type === 'Avondmaal');
  const groceryTotal = eveningMeals.reduce((s, m) => s + m.totalPrice, 0);
  const shoppingList = aggregateShopping(eveningMeals, products, scale);
  const storesRanked = rankStores(stores, groceryTotal, settings);
  const shopTotal = shoppingTotal(shoppingList, pantryChecked);

  return {
    meals,
    stores: storesRanked,
    shoppingList,
    tips: TIPS,
    groceryTotal,
    shopTotal,
    fuelCost: storesRanked[0]?.fuel ?? 0,
    totalPersons: settings.adults + settings.baby + settings.peuter + settings.kleuter + settings.kind,
    recipeIds: drawnIds,
    deck: newDeck,
    mealHistory: newHistory,
    weekOf: getWeekOf(),
    pantryChecked,
  };
}

export function shufflePlan(state, recipes, products, stores, settings) {
  const eligible = filterRecipes(recipes, settings);
  const eligibleIds = eligible.map((r) => r.id);
  const currentIds = state.currentPlan?.recipeIds || [];

  const result = reshuffleWeek(state.deck, currentIds, eligibleIds, state.mealHistory);
  const drawnIds = result.drawn;
  const newDeck = result.remaining;
  const newHistory = appendHistory(state.mealHistory, drawnIds);

  const plan = buildWeekPlan({
    recipes,
    products,
    stores,
    settings,
    deck: newDeck,
    mealHistory: newHistory,
    recipeIds: drawnIds,
    pantryChecked: [],
  });

  return plan;
}
