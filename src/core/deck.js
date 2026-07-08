import { calcMealCost } from './products.js';

const HISTORY_LIMIT = 56;

export const FRUIT_PRODUCT_IDS = [
  'appel',
  'bananen',
  'peer',
  'sinaasappel',
  'mandarijn',
  'druiven',
];

export function recipeHasFruit(recipe) {
  return recipe.ingredients?.some((ing) => FRUIT_PRODUCT_IDS.includes(ing.productId)) ?? false;
}

const HEAVY_DINNER_RE =
  /lasagne|gratin|stoof|ovenschotel|mosselen|zuurkool|gehaktbrood|paella|witlof ham|erwten wortel|biefstuk|schnitzel|empanada|kipdijen oven|runderlapjes|chili con carne|mac and cheese|fajita|gehaktballen|spaghetti bolognese|carbonara|stoofvlees|hutsepot|waterzooi|vol-au-vent|saté|saté met|gratin|ovenschotel/i;

const BREAKFAST_RE =
  /omelet|shakshuka|croque|yoghurt|pannenkoek|muesli|granola|smoothie|haver|ontbijt|eier|croutons|brood(?!jes)|pindakaas|banaan/i;

const LUNCH_RE =
  /wrap|salade|soep|pita|burger|visburger|veggie|taco bowl|griekse|pastasalade|tonijn pasta|tomatensoep|preisoep|asperges|bieten|wok groenten|pad thai|croque|omelet|shakshuka|gnocchi|penne|arrabbiata|vissoep|pompoensoep|yoghurt|couscous|muesli|peer|fruit|mandarijn|sinaasappel/i;

const BREAKFAST_EXCLUDE_RE = /soep|stoof|gratin|stamppot|pasta|bolognese|curry|saté|biefstuk|nasi|bami|risotto|zuurkool|taco|gehaktbrood/i;

const ONBIJT_DINNER_RE =
  /soep|stoof|gratin|stamppot|roerbak|bolognese|curry|saté|biefstuk|wrap|taco|nasi|bami|risotto|pasta|gehakt|zuurkool|wok|oven|schotel|stamppot/i;

const CHICKEN_PRODUCT_IDS = ['kipfilet', 'kipdijen'];

export function isChickenRecipe(recipe) {
  if (!recipe) return false;
  if (recipe.ingredients?.some((ing) => CHICKEN_PRODUCT_IDS.includes(ing.productId))) return true;
  return /kip/i.test(recipe.name);
}

export function isSimpleMeatBreakfast(recipe) {
  if (!recipe.tags.includes('vlees')) return false;
  const n = recipe.name.toLowerCase();
  if (ONBIJT_DINNER_RE.test(n) && !/croque|tosti|omelet|boterham|toast|hesp/i.test(n)) return false;
  if (recipe.mealTypes?.includes('ontbijt')) {
    return recipe.time <= 25 && recipe.kcal <= 550;
  }
  return /croque|tosti|omelet|boterham|toast|hesp/i.test(n) && recipe.time <= 25 && recipe.kcal <= 550;
}

export function isOntbijtAppropriate(recipe, settings) {
  const n = recipe.name.toLowerCase();
  if (ONBIJT_DINNER_RE.test(n) && !isSimpleMeatBreakfast(recipe)) return false;
  if (isSimpleMeatBreakfast(recipe)) return true;
  if (recipe.mealTypes?.includes('ontbijt')) {
    if (isHeavyDinner(recipe)) return false;
    return recipe.time <= 25;
  }
  if (isBreakfastExcluded(recipe, settings)) return false;
  if (isHeavyDinner(recipe)) return false;
  if (recipe.time > 25 || recipe.kcal > 450) return false;
  return BREAKFAST_RE.test(n) || recipe.kcal <= 380;
}

export function isLunchAppropriate(recipe) {
  if (isHeavyDinner(recipe)) return false;
  return recipeMealTypes(recipe).includes('lunch');
}

export function isCheapVegetarianBreakfast(recipe) {
  if (!recipe.tags.includes('vegetarisch')) return false;
  if (isHeavyDinner(recipe)) return false;
  if (recipe.time > 20 || recipe.kcal > 420) return false;
  const n = recipe.name.toLowerCase();
  if (/soep|stoof|gratin|pasta|curry|risotto/i.test(n)) return false;
  return (
    recipe.mealTypes?.includes('ontbijt') ||
    BREAKFAST_RE.test(n) ||
    (recipe.kcal <= 350 && /brood|haver|muesli|yoghurt|ei/i.test(n))
  );
}

function augmentLunchWithFruit(pool, recipes, settings) {
  const seen = new Set(pool.map((r) => r.id));
  const next = [...pool];
  for (const r of recipes) {
    if (seen.has(r.id)) continue;
    if (!recipeMatchesProteinPrefs(r, settings)) continue;
    if (!recipeMealTypes(r).includes('lunch')) continue;
    if (!recipeHasFruit(r) || isHeavyDinner(r)) continue;
    next.push(r);
    seen.add(r.id);
  }
  return next;
}

function hasExclusiveProteinPref(prefs) {
  const proteins = PROTEIN_PREFS.filter((p) => prefs.includes(p));
  return proteins.length === 1;
}

export function isHeavyDinner(recipe) {
  const n = recipe.name.toLowerCase();
  return recipe.kcal >= 550 || recipe.time >= 45 || HEAVY_DINNER_RE.test(n);
}

export function isBreakfastExcluded(recipe, settings) {
  if (settings.optimize !== 'price') return false;
  if (recipe.mealTypes?.includes('ontbijt')) return false;
  return BREAKFAST_EXCLUDE_RE.test(recipe.name.toLowerCase());
}

export function recipeMealTypes(recipe) {
  if (recipe.mealTypes?.length) return recipe.mealTypes;

  const n = recipe.name.toLowerCase();
  const heavy = isHeavyDinner(recipe);
  const types = new Set();

  const breakfastish =
    !heavy &&
    ((recipe.kcal <= 420 && recipe.time <= 25) ||
      BREAKFAST_RE.test(n) ||
      (recipe.kcal <= 350 && /brood/i.test(n) && !/soep/i.test(n)));

  const lunchish =
    !heavy &&
    ((recipe.kcal <= 520 && recipe.time <= 35) || LUNCH_RE.test(n));

  if (breakfastish) types.add('ontbijt');
  if (lunchish) types.add('lunch');
  types.add('avondmaal');

  if (breakfastish && !lunchish && recipe.kcal <= 320) {
    types.delete('avondmaal');
  }

  return [...types];
}

function augmentVleesOntbijtPool(pool, recipes, settings) {
  const prefs = settings.prefs || [];
  if (!hasExclusiveProteinPref(prefs) || !prefs.includes('vlees')) return pool;

  const seen = new Set(pool.map((r) => r.id));
  const next = [...pool];
  for (const r of recipes) {
    if (seen.has(r.id)) continue;
    if (!isCheapVegetarianBreakfast(r)) continue;
    next.push(r);
    seen.add(r.id);
  }
  return next;
}

export function filterRecipesForMealType(recipes, settings, mealType, products = null, scale = 1, recipeCosts = null) {
  const prefs = settings.prefs || [];
  const proteins = PROTEIN_PREFS.filter((p) => prefs.includes(p));
  const exclusiveProtein = hasExclusiveProteinPref(prefs);

  let pool = filterRecipes(recipes, settings, products, scale, recipeCosts).filter((r) =>
    recipeMealTypes(r).includes(mealType),
  );

  if (mealType === 'ontbijt') {
    pool = pool.filter((r) => isOntbijtAppropriate(r, settings));
    if (exclusiveProtein && prefs.includes('vlees')) {
      pool = augmentVleesOntbijtPool(pool, recipes, settings);
    }
  }

  if (mealType === 'lunch') {
    pool = augmentLunchWithFruit(pool, recipes, settings);
  }

  if (pool.length >= 7) return pool;

  const filtered = filterRecipes(recipes, settings, products, scale, recipeCosts);

  if (mealType === 'ontbijt') {
    const seen = new Set(pool.map((r) => r.id));
    const add = (list) => {
      for (const r of list) {
        if (!seen.has(r.id)) {
          pool.push(r);
          seen.add(r.id);
        }
      }
    };

    add(filtered.filter((r) => isOntbijtAppropriate(r, settings) || isSimpleMeatBreakfast(r)));

    if (pool.length < 7 && prefs.includes('vegetarisch')) {
      add(recipes.filter((r) => isCheapVegetarianBreakfast(r)));
    } else if (pool.length < 7 && prefs.includes('vlees') && exclusiveProtein) {
      add(
        filtered.filter(
          (r) =>
            r.tags.includes('vlees') &&
            (isSimpleMeatBreakfast(r) || (isOntbijtAppropriate(r, settings) && r.time <= 25)),
        ),
      );
      add(recipes.filter((r) => isCheapVegetarianBreakfast(r)));
    }

    pool.sort((a, b) => a.kcal - b.kcal || a.time - b.time);
  } else if (mealType === 'lunch') {
    pool = filtered
      .filter((r) => !isHeavyDinner(r) && recipeMealTypes(r).includes('lunch'))
      .sort((a, b) => a.kcal - b.kcal || a.time - b.time);
  } else {
    pool = filtered.filter((r) => recipeMealTypes(r).includes('avondmaal'));
  }

  if (pool.length < 7 && mealType !== 'ontbijt') {
    pool = filtered.filter((r) => recipeMealTypes(r).includes(mealType));
  }
  if (pool.length < 7 && mealType === 'ontbijt') {
    pool = filtered
      .filter((r) => {
        if (isHeavyDinner(r)) return false;
        if (isOntbijtAppropriate(r, settings) || isSimpleMeatBreakfast(r)) return true;
        return prefs.includes('vegetarisch') && isCheapVegetarianBreakfast(r);
      })
      .sort((a, b) => a.kcal - b.kcal || a.time - b.time);
  }

  return pool;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function mealCost(recipe, products, scale, recipeCosts) {
  if (recipeCosts?.[recipe.id] != null) return recipeCosts[recipe.id] * scale;
  if (products) return calcMealCost(recipe, products, scale).totalPrice;
  return recipe.ingredients?.length || 0;
}

const PROTEIN_PREFS = ['vlees', 'vis', 'vegetarisch'];
const STYLE_PREFS = ['pasta', 'comfort', 'aziatisch', 'snel', 'gezond', 'budgetarm', 'kindvriendelijk'];

/** Gevarieerd alone = open pool; gevarieerd + other prefs = filters stay on, variety via quotas. */
export function skipsHardFilters(prefs) {
  const other = (prefs || []).filter((p) => p !== 'gevarieerd');
  return (prefs || []).includes('gevarieerd') && other.length === 0;
}

export function hasFilteringPrefs(settings) {
  const prefs = settings.prefs || [];
  if (skipsHardFilters(prefs)) return false;
  return (
    PROTEIN_PREFS.some((p) => prefs.includes(p)) ||
    STYLE_PREFS.some((p) => prefs.includes(p)) ||
    prefs.includes('halal')
  );
}

export function getActivePrefGroups(settings) {
  const prefs = settings.prefs || [];
  return {
    proteins: PROTEIN_PREFS.filter((p) => prefs.includes(p)),
    styles: STYLE_PREFS.filter((p) => prefs.includes(p)),
  };
}

function activeProteinPrefs(prefs) {
  return PROTEIN_PREFS.filter((p) => prefs.includes(p));
}

export function matchesProteinPref(recipe, pref) {
  if (pref === 'vegetarisch') return recipe.tags.includes('vegetarisch');
  if (pref === 'vlees') return recipe.tags.includes('vlees');
  if (pref === 'vis') return recipe.tags.includes('vis');
  return false;
}

export function recipeMatchesProteinPrefs(recipe, settings) {
  const prefs = settings.prefs || [];
  const proteins = activeProteinPrefs(prefs);
  if (!proteins.length || skipsHardFilters(prefs)) return true;
  if (proteins.length === 1 && proteins[0] === 'vis') {
    return recipe.tags.includes('vis') || recipe.tags.includes('vegetarisch');
  }
  return proteins.some((p) => matchesProteinPref(recipe, p));
}

export function canSubstituteRecipe(current, alt, settings, mealType = null) {
  if (!current || !alt) return true;
  const prefs = settings.prefs || [];
  const proteins = activeProteinPrefs(prefs);
  if (!proteins.length) return true;

  if (skipsHardFilters(prefs)) {
    const currentMatches = proteins.some((p) => matchesProteinPref(current, p));
    const altMatches = proteins.some((p) => matchesProteinPref(alt, p));
    if (currentMatches && !altMatches) return false;
    return true;
  }

  if (
    mealType === 'ontbijt' &&
    hasExclusiveProteinPref(prefs) &&
    proteins[0] === 'vlees' &&
    isCheapVegetarianBreakfast(alt)
  ) {
    return true;
  }

  return proteins.some((p) => matchesProteinPref(alt, p));
}

export function matchesStylePref(recipe, pref, settings) {
  if (pref === 'pasta' || pref === 'comfort' || pref === 'aziatisch') {
    return recipe.tags.includes(pref);
  }
  if (pref === 'snel') return recipe.time <= 30 || recipe.tags.includes('snel');
  if (pref === 'gezond') return recipe.kcal < 600 || recipe.tags.includes('gezond');
  if (pref === 'budgetarm') return recipe.tags.includes('goedkoop');
  if (pref === 'kindvriendelijk') {
    const kids = settings.baby + settings.peuter + settings.kleuter + settings.kind;
    return recipe.kid || recipe.tags.includes('kindvriendelijk') || kids === 0;
  }
  return true;
}

export function prefScore(recipe, settings) {
  const prefs = settings.prefs || [];
  const varied = prefs.includes('gevarieerd');
  const proteinWeight = varied ? 2 : 4;
  const styleWeight = varied ? 2 : 3;
  let score = 0;

  for (const pref of PROTEIN_PREFS) {
    if (prefs.includes(pref) && matchesProteinPref(recipe, pref)) score += proteinWeight;
  }
  for (const pref of ['pasta', 'comfort', 'aziatisch']) {
    if (prefs.includes(pref) && recipe.tags.includes(pref)) score += styleWeight;
  }
  if (prefs.includes('snel') && (recipe.time <= 30 || recipe.tags.includes('snel'))) score += varied ? 1 : 2;
  if (prefs.includes('gezond') && (recipe.kcal < 600 || recipe.tags.includes('gezond'))) score += varied ? 1 : 2;
  if (prefs.includes('budgetarm') && recipe.tags.includes('goedkoop')) score += varied ? 1 : 2;
  if (prefs.includes('kindvriendelijk') && (recipe.kid || recipe.tags.includes('kindvriendelijk'))) {
    score += varied ? 1 : 2;
  }
  if (prefs.includes('halal') && !recipe.tags.includes('varken')) score += 1;

  return score;
}

function applyProteinFilter(pool, prefs) {
  const proteins = activeProteinPrefs(prefs);
  if (!proteins.length || skipsHardFilters(prefs)) return pool;

  if (proteins.length === 1 && proteins[0] === 'vis') {
    return pool.filter((m) => m.tags.includes('vis') || m.tags.includes('vegetarisch'));
  }
  return pool.filter((m) => proteins.some((p) => matchesProteinPref(m, p)));
}

function applyStyleFilter(pool, prefs, settings) {
  if (skipsHardFilters(prefs)) return pool;

  const styles = STYLE_PREFS.filter((p) => prefs.includes(p));
  if (!styles.length) return pool;

  return pool.filter((m) => styles.some((p) => matchesStylePref(m, p, settings)));
}

function relaxPool(recipes, settings, products, scale, recipeCosts, skipStyles = false) {
  const prefs = settings.prefs || [];
  let pool = [...recipes];

  pool = applyProteinFilter(pool, prefs);
  if (!skipStyles) pool = applyStyleFilter(pool, prefs, settings);

  if (prefs.includes('halal')) {
    pool = pool.filter((m) => !m.tags.includes('varken'));
  }
  if (prefs.includes('gezond')) {
    const healthy = pool.filter((m) => m.kcal < 600);
    if (healthy.length >= 7) pool = healthy;
  }

  const kids = settings.baby + settings.peuter + settings.kleuter + settings.kind;
  if (prefs.includes('kindvriendelijk') || kids > 0) {
    const kf = pool.filter((m) => m.kid);
    if (kf.length >= 7) pool = kf;
  }

  if (prefs.includes('snel')) {
    pool.sort((a, b) => a.time - b.time);
  }
  if (prefs.includes('budgetarm')) {
    pool.sort(
      (a, b) => mealCost(a, products, scale, recipeCosts) - mealCost(b, products, scale, recipeCosts),
    );
  }

  return pool;
}

export function filterRecipes(recipes, settings, products = null, scale = 1, recipeCosts = null) {
  let pool = relaxPool(recipes, settings, products, scale, recipeCosts);

  if (pool.length < 7) {
    pool = relaxPool(recipes, settings, products, scale, recipeCosts, true);
  }
  if (pool.length < 7) {
    const prefs = settings.prefs || [];
    const proteins = activeProteinPrefs(prefs);
    if (proteins.length && !skipsHardFilters(prefs)) {
      pool = applyProteinFilter([...recipes], prefs);
    }
  }
  if (pool.length < 7) pool = [...recipes];

  return pool;
}

export function ensureDeck(eligibleIds, deck, mealHistory) {
  const eligibleSet = new Set(eligibleIds);
  let d = deck.filter((id) => eligibleSet.has(id));

  if (d.length < 7) {
    const historySet = new Set(mealHistory);
    const fresh = eligibleIds.filter((id) => !historySet.has(id));
    const source = fresh.length >= 7 ? fresh : eligibleIds;
    d = [...d, ...shuffle(source.filter((id) => !d.includes(id)))];
  }

  if (d.length < 7) {
    d = shuffle(eligibleIds);
  }

  return d;
}

export function drawWeek(deck, count = 7) {
  const drawn = deck.slice(0, count);
  const remaining = deck.slice(count);
  return { drawn, remaining };
}

export function appendHistory(mealHistory, drawnIds) {
  const next = [...mealHistory, ...drawnIds];
  return next.slice(-HISTORY_LIMIT);
}

export function reshuffleWeek(deck, drawnIds, eligibleIds, mealHistory) {
  const back = [...drawnIds, ...deck.filter((id) => !drawnIds.includes(id))];
  let d = ensureDeck(eligibleIds, back, mealHistory);
  return drawWeek(d, 7);
}

export { HISTORY_LIMIT };
