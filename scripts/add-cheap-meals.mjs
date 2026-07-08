/**
 * Adds budget-friendly breakfast, lunch, and dinner recipes for weekly variety.
 * Run: node scripts/add-cheap-meals.mjs
 */
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { buildRecipeCostIndex } from '../src/core/products.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..', 'public', 'data');

const products = JSON.parse(readFileSync(join(dataDir, 'products.json'), 'utf8'));
const recipes = JSON.parse(readFileSync(join(dataDir, 'recipes.json'), 'utf8'));

function ing(productId, amount, unit = 'g') {
  return { productId, amount, unit };
}

const NEW_RECIPES = [
  // —— Cheap breakfasts ——
  {
    id: 'r206',
    name: 'Boterham met ei',
    time: 10,
    kcal: 320,
    mealTypes: ['ontbijt'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('boterhammen_dik', 4, 'st'), ing('eieren', 2, 'st'), ing('boter', 15, 'g')],
    steps: ['Bak eieren als spiegelei.', 'Beleg boterhammen met boter en ei.'],
    tip: 'Peper en zout volstaan.',
  },
  {
    id: 'r207',
    name: 'Yoghurt met muesli',
    time: 5,
    kcal: 300,
    mealTypes: ['ontbijt'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('yoghurt', 400, 'g'), ing('muesli', 80, 'g'), ing('bananen', 1, 'st')],
    steps: ['Schep yoghurt in kom.', 'Meng muesli en plakjes banaan erdoor.'],
    tip: 'Ook lekker met appel.',
  },
  {
    id: 'r208',
    name: 'Tosti kaas',
    time: 8,
    kcal: 380,
    mealTypes: ['ontbijt', 'lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'kindvriendelijk'],
    kid: true,
    ingredients: [ing('boterhammen_dik', 4, 'st'), ing('geraspte_kaas', 60, 'g'), ing('boter', 10, 'g')],
    steps: ['Beleg brood met kaas.', 'Boter buitenkant en gril goudbruin.'],
    tip: 'Tosti-ijzer of pan volstaat.',
  },
  {
    id: 'r209',
    name: 'Havermout met kaneel',
    time: 10,
    kcal: 290,
    mealTypes: ['ontbijt'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('havermout', 100, 'g'), ing('melk', 300, 'ml'), ing('appel', 1, 'st')],
    steps: ['Kook havermout met melk 5 min.', 'Snijd appel en roer erdoor.'],
    tip: 'Goedkoop en vullend.',
  },
  {
    id: 'r210',
    name: 'Kipboterham',
    time: 12,
    kcal: 360,
    mealTypes: ['ontbijt', 'lunch'],
    tags: ['vlees', 'snel', 'goedkoop'],
    kid: true,
    ingredients: [ing('boterhammen_dik', 4, 'st'), ing('kipfilet', 120, 'g'), ing('boter', 10, 'g')],
    steps: ['Bak kipreepjes gaar.', 'Beleg boterhammen met kip.'],
    tip: 'Ook lekker met mosterd.',
  },
  {
    id: 'r211',
    name: 'Omelet met kaas',
    time: 12,
    kcal: 340,
    mealTypes: ['ontbijt', 'lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop'],
    kid: true,
    ingredients: [ing('eieren', 4, 'st'), ing('geraspte_kaas', 40, 'g'), ing('melk', 50, 'ml')],
    steps: ['Klop eieren met melk.', 'Bak omelet en strooi kaas erover.'],
    tip: 'Dek af zodat kaas smelt.',
  },
  // —— Cheap lunches ——
  {
    id: 'r212',
    name: 'Tomatensoep met brood',
    time: 20,
    kcal: 320,
    mealTypes: ['lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('tomatensaus', 400, 'ml'), ing('ui', 1, 'st'), ing('boterhammen_dik', 4, 'st')],
    steps: ['Fruit ui, voeg tomatensaus toe en verwarm.', 'Serveer met brood.'],
    tip: 'Basilicum als je hebt.',
  },
  {
    id: 'r213',
    name: 'Wrap met kaas en sla',
    time: 10,
    kcal: 350,
    mealTypes: ['lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop'],
    kid: true,
    ingredients: [ing('wraps', 2, 'st'), ing('geraspte_kaas', 50, 'g'), ing('sla', 80, 'g')],
    steps: ['Beleg wraps met kaas en sla.', 'Rol op en serveer.'],
    tip: 'Tomatensaus maakt het natter.',
  },
  {
    id: 'r214',
    name: 'Kip wrap simpel',
    time: 15,
    kcal: 400,
    mealTypes: ['lunch'],
    tags: ['vlees', 'snel', 'goedkoop'],
    kid: true,
    ingredients: [ing('wraps', 2, 'st'), ing('kipfilet', 200, 'g'), ing('sla', 60, 'g')],
    steps: ['Bak kipreepjes.', 'Vul wraps met kip en sla.'],
    tip: 'Yoghurtdressing past erbij.',
  },
  {
    id: 'r215',
    name: 'Linzensoep klein',
    time: 25,
    kcal: 310,
    mealTypes: ['lunch', 'avondmaal'],
    tags: ['vegetarisch', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('rode_linzen', 150, 'g'), ing('ui', 1, 'st'), ing('knoflook', 1, 'st')],
    steps: ['Fruit ui en knoflook.', 'Voeg linzen en water toe, kook 20 min.'],
    tip: 'Komijn geeft extra smaak.',
  },
  {
    id: 'r216',
    name: 'Pasta met tomatensaus',
    time: 20,
    kcal: 420,
    mealTypes: ['lunch', 'avondmaal'],
    tags: ['vegetarisch', 'pasta', 'goedkoop', 'kindvriendelijk'],
    kid: true,
    ingredients: [ing('penne', 250, 'g'), ing('tomatensaus', 400, 'ml'), ing('geraspte_kaas', 30, 'g')],
    steps: ['Kook pasta.', 'Verwarm tomatensaus en meng erdoor.'],
    tip: 'Simpel en kindvriendelijk.',
  },
  {
    id: 'r217',
    name: 'Rijst met ei en groente',
    time: 18,
    kcal: 380,
    mealTypes: ['lunch'],
    tags: ['vegetarisch', 'goedkoop', 'aziatisch'],
    kid: true,
    ingredients: [ing('rijst', 200, 'g'), ing('eieren', 2, 'st'), ing('wortelen', 150, 'g')],
    steps: ['Kook rijst.', 'Roerbak wortel en ei, meng met rijst.'],
    tip: 'Sojasaus erbij werkt goed.',
  },
  {
    id: 'r218',
    name: 'Kippensoep licht',
    time: 25,
    kcal: 340,
    mealTypes: ['lunch'],
    tags: ['vlees', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('kipfilet', 200, 'g'), ing('wortelen', 150, 'g'), ing('ui', 1, 'st')],
    steps: ['Kook kip met groente in water 20 min.', 'Snijd kip en serveer als lichte soep.'],
    tip: 'Noodles erbij maakt het vullender.',
  },
  // —— Cheap dinners ——
  {
    id: 'r219',
    name: 'Aardappelpuree met wortelen',
    time: 25,
    kcal: 380,
    mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'goedkoop', 'comfort', 'kindvriendelijk'],
    kid: true,
    ingredients: [ing('aardappelen', 600, 'g'), ing('wortelen', 200, 'g'), ing('melk', 100, 'ml')],
    steps: ['Kook aardappelen en wortelen.', 'Stamp met melk tot puree.'],
    tip: 'Klassiek en goedkoop.',
  },
  {
    id: 'r220',
    name: 'Rijst met kip en doperwten',
    time: 25,
    kcal: 450,
    mealTypes: ['avondmaal'],
    tags: ['vlees', 'goedkoop', 'kindvriendelijk'],
    kid: true,
    ingredients: [ing('rijst', 250, 'g'), ing('kipfilet', 250, 'g'), ing('doperwten', 150, 'g')],
    steps: ['Kook rijst.', 'Bak kip, voeg doperwten toe en serveer op rijst.'],
    tip: 'Sojasaus voor extra smaak.',
  },
  {
    id: 'r221',
    name: 'Penne met kaassaus',
    time: 22,
    kcal: 480,
    mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'pasta', 'goedkoop', 'comfort', 'kindvriendelijk'],
    kid: true,
    ingredients: [ing('penne', 250, 'g'), ing('melk', 200, 'ml'), ing('geraspte_kaas', 80, 'g')],
    steps: ['Kook penne.', 'Meng met warme melk en kaas.'],
    tip: 'Peper en nootmuskaat erbij.',
  },
  {
    id: 'r222',
    name: 'Omelet met aardappelen',
    time: 20,
    kcal: 420,
    mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'goedkoop', 'snel'],
    kid: true,
    ingredients: [ing('aardappelen', 400, 'g'), ing('eieren', 4, 'st'), ing('ui', 1, 'st')],
    steps: ['Kook aardappelblokjes.', 'Bak omelet met ui en meng aardappelen erdoor.'],
    tip: 'Spaanse stijl, snel klaar.',
  },
  {
    id: 'r223',
    name: 'Penne met tonijn',
    time: 18,
    kcal: 440,
    mealTypes: ['lunch', 'avondmaal'],
    tags: ['vis', 'pasta', 'goedkoop', 'snel'],
    kid: true,
    ingredients: [ing('penne', 250, 'g'), ing('tonijn_blik', 1, 'st'), ing('tomatensaus', 200, 'ml')],
    steps: ['Kook penne.', 'Meng met tonijn en warme tomatensaus.'],
    tip: 'Kappertjes geven pit.',
  },
  {
    id: 'r224',
    name: 'Stamppot spinazie licht',
    time: 28,
    kcal: 400,
    mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'goedkoop', 'gezond'],
    kid: true,
    ingredients: [ing('aardappelen', 500, 'g'), ing('spinazie', 300, 'g'), ing('melk', 80, 'ml')],
    steps: ['Kook aardappelen.', 'Stamp met spinazie en melk.'],
    tip: 'Nootmuskaat erover.',
  },
  {
    id: 'r225',
    name: 'Kipgehakt met rijst',
    time: 22,
    kcal: 460,
    mealTypes: ['avondmaal'],
    tags: ['vlees', 'goedkoop'],
    kid: true,
    ingredients: [ing('kipfilet', 300, 'g'), ing('rijst', 250, 'g'), ing('tomatensaus', 150, 'ml')],
    steps: ['Hak kip fijn en bak rul.', 'Serveer op rijst met tomatensaus.'],
    tip: 'Goedkoper dan gehakt, zelfde idee.',
  },
];

const existingIds = new Set(recipes.map((r) => r.id));
const toAdd = NEW_RECIPES.filter((r) => !existingIds.has(r.id));
recipes.push(...toAdd);

writeFileSync(join(dataDir, 'recipes.json'), `${JSON.stringify(recipes, null, 2)}\n`);

const costs = buildRecipeCostIndex(recipes, products);
const cheap = toAdd
  .map((r) => ({ id: r.id, name: r.name, cost: costs[r.id], types: r.mealTypes.join('+') }))
  .sort((a, b) => a.cost - b.cost);

console.log(`Added ${toAdd.length} cheap recipes (${recipes.length} total).`);
for (const r of cheap) {
  console.log(`  ${r.id} €${r.cost.toFixed(2)} ${r.name} [${r.types}]`);
}
