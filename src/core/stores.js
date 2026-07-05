import { calcFuelCost } from './fuel.js';

export function rankStores(stores, groceryTotal, settings) {
  const filtered = settings.collectGo ? stores.filter((s) => s.collectGo) : stores;
  const fuel = calcFuelCost(
    settings.dist,
    settings.fuel,
    settings.fuelPricePerLiter,
    settings.fuelConsumption,
  );

  return filtered
    .map((s) => ({
      ...s,
      groceryPrice: +(groceryTotal * s.markup).toFixed(2),
      fuel,
      total: +(groceryTotal * s.markup + fuel).toFixed(2),
    }))
    .sort((a, b) => a.total - b.total);
}

export const TIPS = [
  {
    icon: '🏷️',
    title: 'Huismerken',
    text: 'Bij Lidl en Aldi bespaar je 30–50% met huismerken tegenover A-merken.',
  },
  {
    icon: '🥶',
    title: 'Batch-koken',
    text: 'Maak dubbele porties en vries in — bespaart tijd én geld.',
  },
  {
    icon: '📆',
    title: 'Woensdag-deals',
    text: 'Wekelijkse promoties starten op woensdag bij Colruyt en Delhaize.',
  },
  {
    icon: '🛒',
    title: 'Collect & Go',
    text: 'Online bestellen vermijdt impulsaankopen — gemiddeld €10–15/week bespaard.',
  },
];
