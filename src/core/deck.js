const HISTORY_LIMIT = 56;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function filterRecipes(recipes, settings) {
  const prefs = settings.prefs || [];
  let pool = [...recipes];

  if (prefs.includes('vegetarisch') && !prefs.includes('vlees') && !prefs.includes('vis')) {
    pool = pool.filter((m) => m.tags.includes('vegetarisch'));
  }
  if (prefs.includes('vis') && !prefs.includes('vlees') && !prefs.includes('gevarieerd')) {
    pool = pool.filter((m) => m.tags.includes('vis') || m.tags.includes('vegetarisch'));
  }
  if (prefs.includes('halal')) {
    pool = pool.filter((m) => !m.tags.includes('varken'));
  }
  if (prefs.includes('gezond')) {
    pool = pool.filter((m) => m.kcal < 600);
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
    pool.sort((a, b) => ingredientCount(a) - ingredientCount(b));
  }

  if (pool.length < 7) pool = [...recipes];
  return pool;
}

function ingredientCount(recipe) {
  return recipe.ingredients?.length || 0;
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
