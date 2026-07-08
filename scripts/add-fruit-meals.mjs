/**
 * Adds fruit products and breakfast/lunch recipes with fruit.
 * Run: node scripts/add-fruit-meals.mjs
 */
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..', 'public', 'data');

const products = JSON.parse(readFileSync(join(dataDir, 'products.json'), 'utf8'));
const recipes = JSON.parse(readFileSync(join(dataDir, 'recipes.json'), 'utf8'));

const newProducts = {
  peer: {
    name: 'Peer',
    packAmount: 1,
    packUnit: 'st',
    packLabel: '1 stuk',
    price: 0.55,
    category: 'Groenten & Fruit',
    unit: 'st',
  },
  sinaasappel: {
    name: 'Sinaasappel',
    packAmount: 1,
    packUnit: 'st',
    packLabel: '1 stuk',
    price: 0.65,
    category: 'Groenten & Fruit',
    unit: 'st',
  },
  mandarijn: {
    name: 'Mandarijn',
    packAmount: 1,
    packUnit: 'st',
    packLabel: '1 stuk',
    price: 0.45,
    category: 'Groenten & Fruit',
    unit: 'st',
  },
};

for (const [id, p] of Object.entries(newProducts)) {
  if (!products[id]) products[id] = p;
}

function ing(productId, amount, unit = 'g') {
  return { productId, amount, unit };
}

const newRecipes = [
  {
    id: 'r176',
    name: 'Yoghurt met appel en noten',
    time: 8,
    kcal: 340,
    mealTypes: ['lunch', 'ontbijt'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('yoghurt', 500, 'g'), ing('appel', 1, 'st'), ing('walnoten', 50), ing('honing', 1, 'st')],
    steps: [
      'Snijd appel in stukjes.',
      'Schep yoghurt in kommen.',
      'Top met appel, noten en een beetje honing.',
    ],
    tip: 'Ook lekker als lichte lunch.',
  },
  {
    id: 'r177',
    name: 'Brood met kaas en peer',
    time: 8,
    kcal: 380,
    mealTypes: ['lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'kindvriendelijk'],
    kid: true,
    ingredients: [ing('boterhammen_dik', 6, 'st'), ing('geraspte_kaas', 80), ing('peer', 1, 'st')],
    steps: [
      'Besmeer boterhammen met kaas.',
      'Snijd peer in plakjes.',
      'Leg peer op de boterham.',
    ],
    tip: 'Klassieke Belgische lunchcombinatie.',
  },
  {
    id: 'r178',
    name: 'Salade met appel en walnoten',
    time: 12,
    kcal: 320,
    mealTypes: ['lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('gemengde_sla', 200), ing('appel', 1, 'st'), ing('walnoten', 60), ing('honing', 1, 'st')],
    steps: [
      'Was en scheur sla.',
      'Snijd appel in reepjes.',
      'Meng sla, appel en noten.',
      'Besprenkel met honing.',
    ],
    tip: 'Voeg feta toe voor meer eiwit.',
  },
  {
    id: 'r179',
    name: 'Wrap met hummus en appel',
    time: 10,
    kcal: 400,
    mealTypes: ['lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('wraps', 4, 'st'), ing('hummus', 1, 'st'), ing('appel', 1, 'st'), ing('gemengde_sla', 100)],
    steps: [
      'Smeer wraps in met hummus.',
      'Rasp appel grof.',
      'Beleg met sla en appel.',
      'Rol strak op.',
    ],
    tip: 'Zoet-zout werkt verrassend goed.',
  },
  {
    id: 'r180',
    name: 'Couscous salade met sinaasappel',
    time: 15,
    kcal: 380,
    mealTypes: ['lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond', 'gevarieerd'],
    kid: true,
    ingredients: [
      ing('couscous', 200),
      ing('sinaasappel', 1, 'st'),
      ing('komkommer', 1, 'st'),
      ing('tomaat', 2, 'st'),
      ing('olijfolie', 2, 'st'),
    ],
    steps: [
      'Giet kokend water over couscous, laat wellen.',
      'Snijd groenten en pel sinaasappel.',
      'Meng alles met olijfolie.',
      'Serveer koud of op kamertemperatuur.',
    ],
    tip: 'Bereid de avond ervoor.',
  },
  {
    id: 'r181',
    name: 'Wrap met banaan en pindakaas',
    time: 8,
    kcal: 420,
    mealTypes: ['lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'kindvriendelijk'],
    kid: true,
    ingredients: [ing('wraps', 4, 'st'), ing('pindakaas', 1, 'st'), ing('bananen', 2, 'st'), ing('yoghurt', 100, 'g')],
    steps: [
      'Smeer wraps in met pindakaas.',
      'Snijd banaan in plakjes.',
      'Leg banaan op de wrap en rol op.',
      'Serveer met een lepel yoghurt.',
    ],
    tip: 'Populair bij kinderen.',
  },
  {
    id: 'r182',
    name: 'Boterham met peer en kaas',
    time: 8,
    kcal: 360,
    mealTypes: ['lunch', 'ontbijt'],
    tags: ['vegetarisch', 'snel', 'goedkoop'],
    kid: true,
    ingredients: [ing('boterhammen_dik', 6, 'st'), ing('peer', 1, 'st'), ing('geraspte_kaas', 60)],
    steps: [
      'Snijd peer in dunne plakjes.',
      'Beleg boterhammen met kaas en peer.',
    ],
    tip: 'Rijpe peer is het lekkerst.',
  },
  {
    id: 'r183',
    name: 'Yoghurt bowl met mandarijn',
    time: 8,
    kcal: 300,
    mealTypes: ['lunch', 'ontbijt'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('yoghurt', 500, 'g'), ing('mandarijn', 2, 'st'), ing('muesli', 60)],
    steps: [
      'Pel mandarijnen en verdeel partjes.',
      'Schep yoghurt in kommen.',
      'Top met muesli en mandarijn.',
    ],
    tip: 'Vervang mandarijn door sinaasappel indien gewenst.',
  },
  {
    id: 'r184',
    name: 'Fruitige muesli lunch',
    time: 5,
    kcal: 350,
    mealTypes: ['lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('muesli', 120), ing('yoghurt', 400, 'g'), ing('bananen', 1, 'st'), ing('appel', 1, 'st')],
    steps: [
      'Snijd banaan en appel.',
      'Meng muesli met yoghurt.',
      'Roer fruit erdoor.',
    ],
    tip: 'Snelle lunch zonder koken.',
  },
];

const existingIds = new Set(recipes.map((r) => r.id));
let added = 0;
for (const recipe of newRecipes) {
  if (existingIds.has(recipe.id)) continue;
  recipes.push(recipe);
  existingIds.add(recipe.id);
  added++;
}

writeFileSync(join(dataDir, 'products.json'), JSON.stringify(products, null, 2) + '\n');
writeFileSync(join(dataDir, 'recipes.json'), JSON.stringify(recipes, null, 2) + '\n');
console.log(`Added ${Object.keys(newProducts).length} fruit products (if missing), ${added} fruit recipes.`);
