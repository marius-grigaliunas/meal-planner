export function getScale(settings) {
  const eq =
    settings.adults +
    settings.baby * 0.2 +
    settings.peuter * 0.4 +
    settings.kleuter * 0.6 +
    settings.kind * 0.8;
  return Math.max(eq, 0.5) / 2;
}

export function scaleAmount(amount, scale, unit) {
  if (unit === 'st') return Math.max(1, Math.ceil(amount * scale));
  return +(amount * scale).toFixed(0);
}

/** How many store packs to buy for a scaled ingredient amount. */
export function packsForIngredient(ing, scaled, product) {
  if (!product) return 1;
  const packUnit = product.packUnit || product.unit || 'st';
  const packAmount = product.packAmount || 1;

  if (ing.unit === 'st') {
    if (packUnit === 'st') return Math.max(1, Math.ceil(scaled / packAmount));
    return Math.max(1, Math.ceil(scaled));
  }

  if (packUnit === 'g' || packUnit === 'ml') {
    return Math.max(1, Math.ceil(scaled / packAmount));
  }

  // Recipe uses weight/volume but product is sold per piece (sla, pot, bundle).
  const assumedPerPack =
    product.category === 'Sauzen & Kruiden' || product.category === 'Zuivel & Eieren' ? 500 : 400;
  return Math.max(1, Math.ceil(scaled / assumedPerPack));
}

function packsForPurchase(totalAmount, unit, product) {
  if (!product) return 1;
  const packUnit = product.packUnit || product.unit || 'st';
  const packAmount = product.packAmount || 1;

  if (unit === 'st' && packUnit === 'st') {
    return Math.max(1, Math.ceil(totalAmount / packAmount));
  }
  if ((unit === 'g' || unit === 'ml') && (packUnit === 'g' || packUnit === 'ml')) {
    return Math.max(1, Math.ceil(totalAmount / packAmount));
  }
  if (unit === 'g' || unit === 'ml') {
    const assumedPerPack =
      product.category === 'Sauzen & Kruiden' || product.category === 'Zuivel & Eieren' ? 500 : 400;
    return Math.max(1, Math.ceil(totalAmount / assumedPerPack));
  }
  return Math.max(1, Math.ceil(totalAmount));
}

export function aggregateShopping(meals, products, defaultScale) {
  /** @type {Record<string, { productId: string, totalAmount: number, unit: string }>} */
  const totals = {};

  for (const meal of meals) {
    const mealScale = meal.scale ?? defaultScale;
    for (const ing of meal.ingredients) {
      const scaled = scaleAmount(ing.amount, mealScale, ing.unit);
      if (!totals[ing.productId]) {
        totals[ing.productId] = { productId: ing.productId, totalAmount: 0, unit: ing.unit };
      }
      if (ing.unit === 'st') {
        totals[ing.productId].totalAmount += scaled;
      } else {
        totals[ing.productId].totalAmount += scaled;
      }
    }
  }

  const lines = [];
  for (const t of Object.values(totals)) {
    const product = products[t.productId];
    if (!product) continue;
    const line = toShoppingLine(t.productId, t.totalAmount, t.unit, product);
    lines.push(line);
  }

  return groupByCategory(lines);
}

function toShoppingLine(productId, totalAmount, unit, product) {
  const packsNeeded = packsForPurchase(totalAmount, unit, product);
  let displayQty = product.packLabel;
  if (packsNeeded > 1) {
    displayQty = `${packsNeeded}× ${product.packLabel}`;
  }

  const price = +(packsNeeded * product.price).toFixed(2);

  return {
    productId,
    name: product.name,
    qty: displayQty,
    packsNeeded,
    price,
    category: product.category,
  };
}

function groupByCategory(lines) {
  /** @type {Record<string, typeof lines>} */
  const groups = {};
  const order = [
    'Groenten & Fruit',
    'Vlees & Vis',
    'Zuivel & Eieren',
    'Droogwaren & Pasta',
    'Sauzen & Kruiden',
    'Diepvries',
    'Brood & Bakkerij',
    'Overige',
  ];

  for (const line of lines) {
    const cat = line.category || 'Overige';
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(line);
  }

  const sorted = {};
  for (const cat of order) {
    if (groups[cat]?.length) sorted[cat] = groups[cat];
  }
  for (const cat of Object.keys(groups)) {
    if (!sorted[cat]) sorted[cat] = groups[cat];
  }
  return sorted;
}

export function calcMealCost(meal, products, scale) {
  let total = 0;
  const ingredients = meal.ingredients.map((ing) => {
    const product = products[ing.productId];
    if (!product) return { ...ing, name: ing.productId, qty: '', price: 0 };
    const scaled = scaleAmount(ing.amount, scale, ing.unit);
    const packs = packsForIngredient(ing, scaled, product);
    const price = +(packs * product.price).toFixed(2);
    total += price;
    const qtyLabel =
      ing.unit === 'st'
        ? `${scaled} st`
        : scaled >= 1000
          ? `${(scaled / 1000).toFixed(1)} kg`
          : `${scaled}${ing.unit}`;
    return {
      productId: ing.productId,
      name: product.name,
      qty: qtyLabel,
      price,
      amount: ing.amount,
      unit: ing.unit,
    };
  });
  return { ingredients, totalPrice: +total.toFixed(2) };
}

/** Per-recipe meal cost at baseline scale (2 adults). */
export function buildRecipeCostIndex(recipes, products) {
  const scale = 1;
  const index = {};
  for (const recipe of recipes) {
    index[recipe.id] = calcMealCost(recipe, products, scale).totalPrice;
  }
  return index;
}

export function shoppingTotal(shoppingList, pantryChecked = []) {
  const checked = new Set(pantryChecked);
  let total = 0;
  for (const items of Object.values(shoppingList)) {
    for (const item of items) {
      if (!checked.has(item.productId)) total += item.price;
    }
  }
  return +total.toFixed(2);
}
