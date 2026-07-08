/**
 * Updates public/data/products.json to Belgian discount-store averages (Jul 2026).
 * Sources: Test-Aankoop supermarktmandje May–Jul 2026, Numbeo BE Jun 2026, EggRadar BE Jul 2026.
 */
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const productsPath = join(root, 'public/data/products.json');

/** Explicit Jul 2026 pack prices (€). */
const OVERRIDES = {
  ei: 0.36,
  eieren: 0.36,
  melk: 1.13,
  rundergehakt: 4.75,
  gehakt_half_om_half: 4.55,
  aardappelen: 1.07,
  spaghetti: 1.12,
  penne: 1.09,
  rijst: 1.45,
  brood: 1.25,
  boterhammen_dik: 0.16, // per snee (~€1.89 brood / 12 dikke sneden)
  ui: 0.52,
  knoflook: 0.48,
  tomatensaus: 1.65,
  geraspte_kaas: 0.95,
  boter: 2.35,
  yoghurt: 1.29,
  pindakaas: 1.89,
  havermout: 0.65,
  muesli: 1.49,
  bananen: 0.35,
  appel: 0.42,
  kipfilet: 9.69,
  kipdijen: 5.79,
  zalm: 12.99,
  diepvriesfriet: 1.89,
  groentebouillon: 0.95,
  groentesbouillon: 0.95,
  olijfolie: 3.49,
  sojasaus: 1.29,
  hummus: 1.49,
  kidneybonen: 0.89,
  rode_linzen: 1.39,
  kaas_plakken: 2.29,
  tomatensoep: 1.19,
  komkommer: 0.79,
  tomaat: 0.55,
  wraps: 1.69,
  wortel: 0.89,
  paprika: 1.29,
  gemengde_groenten: 2.19,
  kaneel: 0.89,
};

/** Category-based inflation factors vs legacy seed data (Jul 2026 BE). */
const CATEGORY_FACTOR = {
  'Vlees & Vis': 1.06,
  'Zuivel & Eieren': 1.03,
  'Groenten & Fruit': 0.97,
  'Droogwaren & Pasta': 1.04,
  'Sauzen & Kruiden': 1.03,
  Diepvries: 0.98,
  'Brood & Bakkerij': 1.04,
  Overige: 1.02,
};

const products = JSON.parse(readFileSync(productsPath, 'utf8'));

for (const [id, product] of Object.entries(products)) {
  if (OVERRIDES[id] != null) {
    product.price = OVERRIDES[id];
    continue;
  }
  const factor = CATEGORY_FACTOR[product.category] ?? 1.02;
  product.price = +Math.max(0.35, product.price * factor).toFixed(2);
}

writeFileSync(productsPath, `${JSON.stringify(products, null, 2)}\n`);
console.log(`Updated ${Object.keys(products).length} products for Jul 2026.`);
