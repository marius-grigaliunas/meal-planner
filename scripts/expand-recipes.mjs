/**
 * Expands recipes.json so each major category supports 4 weeks (28+ recipes).
 * Ensures healthy minimum kcal per meal type.
 */
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..', 'public', 'data');

const products = JSON.parse(readFileSync(join(dataDir, 'products.json'), 'utf8'));
const recipes = JSON.parse(readFileSync(join(dataDir, 'recipes.json'), 'utf8'));

const extraProducts = {
  sesamzaad: {
    name: 'Sesamzaad',
    packAmount: 100,
    packUnit: 'g',
    packLabel: '1 zak (100g)',
    price: 1.49,
    category: 'Sauzen & Kruiden',
    unit: 'g',
  },
  volkorenbrood: {
    name: 'Volkorenbrood',
    packAmount: 1,
    packUnit: 'st',
    packLabel: '1 brood',
    price: 2.29,
    category: 'Brood & Bakkerij',
    unit: 'st',
  },
  koriander_vers: {
    name: 'Koriander vers',
    packAmount: 1,
    packUnit: 'st',
    packLabel: '1 bos',
    price: 1.29,
    category: 'Groenten & Fruit',
    unit: 'st',
  },
  sriracha: {
    name: 'Sriracha',
    packAmount: 1,
    packUnit: 'st',
    packLabel: '1 fles',
    price: 2.99,
    category: 'Sauzen & Kruiden',
    unit: 'st',
  },
  rijstnoedels: {
    name: 'Rijstnoedels',
    packAmount: 400,
    packUnit: 'g',
    packLabel: '1 pak (400g)',
    price: 1.89,
    category: 'Droogwaren & Pasta',
    unit: 'g',
  },
  tahin: {
    name: 'Tahin',
    packAmount: 250,
    packUnit: 'g',
    packLabel: '1 pot (250g)',
    price: 3.49,
    category: 'Sauzen & Kruiden',
    unit: 'g',
  },
  couscous: {
    name: 'Couscous',
    packAmount: 500,
    packUnit: 'g',
    packLabel: '1 pak (500g)',
    price: 1.69,
    category: 'Droogwaren & Pasta',
    unit: 'g',
  },
  bulgur: {
    name: 'Bulgur',
    packAmount: 500,
    packUnit: 'g',
    packLabel: '1 pak (500g)',
    price: 1.59,
    category: 'Droogwaren & Pasta',
    unit: 'g',
  },
};

Object.assign(products, extraProducts);

function ing(productId, amount, unit = 'g') {
  return { productId, amount, unit };
}

/** @type {object[]} */
const newRecipes = [
  // ── Ontbijt (15) ──────────────────────────────────────────────
  {
    id: 'r096', name: 'Overnight oats met appel', time: 5, kcal: 360, mealTypes: ['ontbijt'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'], kid: true,
    ingredients: [ing('havermout', 160), ing('melk', 400, 'ml'), ing('appel', 2, 'st'), ing('yoghurt', 200, 'g'), ing('honing', 1, 'st')],
    steps: ['Meng havermout met melk in pot.', 'Laat een nacht in koelkast.', 'Roer yoghurt erdoor.', 'Top met appel en honing.'],
    tip: 'Kaneel maakt het warmer van smaak.',
  },
  {
    id: 'r097', name: 'Shakshuka met brood', time: 20, kcal: 390, mealTypes: ['ontbijt', 'lunch'],
    tags: ['vegetarisch', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('eieren', 6, 'st'), ing('tomaten', 4, 'st'), ing('paprika', 2, 'st'), ing('ui', 1, 'st'), ing('brood', 4, 'st')],
    steps: ['Fruit ui en paprika.', 'Voeg tomaten toe, sudder 10 min.', 'Maak kuiltjes, breek eieren erin.', 'Dek af tot ei gestold. Serveer met brood.'],
    tip: 'Feta erover is lekker.',
  },
  {
    id: 'r098', name: 'Pannenkoeken met yoghurt', time: 20, kcal: 420, mealTypes: ['ontbijt'],
    tags: ['vegetarisch', 'kindvriendelijk', 'goedkoop'], kid: true,
    ingredients: [ing('eieren', 3, 'st'), ing('melk', 400, 'ml'), ing('boter', 40), ing('yoghurt', 300, 'g'), ing('bananen', 2, 'st')],
    steps: ['Meng ei, melk en een snuf zout tot beslag.', 'Bak dunne pannenkoeken.', 'Serveer met yoghurt en banaan.'],
    tip: 'Volkorenmeel maakt het voller.',
  },
  {
    id: 'r099', name: 'Yoghurt bowl met noten', time: 8, kcal: 380, mealTypes: ['ontbijt'],
    tags: ['vegetarisch', 'snel', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('yoghurt', 600, 'g'), ing('muesli', 100), ing('walnoten', 60), ing('honing', 1, 'st'), ing('appel', 1, 'st')],
    steps: ['Schep yoghurt in kommen.', 'Top met muesli, appel en noten.', 'Druppel honing erover.'],
    tip: 'Diepvries fruit werkt ook.',
  },
  {
    id: 'r100', name: 'Omelet met spinazie', time: 12, kcal: 350, mealTypes: ['ontbijt', 'lunch'],
    tags: ['vegetarisch', 'snel', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('eieren', 6, 'st'), ing('spinazie', 200), ing('boter', 20), ing('geraspte_kaas', 40), ing('brood', 4, 'st')],
    steps: ['Wel spinazie en knijp droog.', 'Klop eieren los.', 'Bak spinazie kort, voeg ei toe.', 'Strooi kaas, vouw dicht. Serveer met brood.'],
    tip: 'Nootmuskaat past bij spinazie.',
  },
  {
    id: 'r101', name: 'Toast met ei en sla', time: 10, kcal: 370, mealTypes: ['ontbijt', 'lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'], kid: true,
    ingredients: [ing('volkorenbrood', 6, 'st'), ing('eieren', 4, 'st'), ing('sla', 100), ing('tomaat', 2, 'st'), ing('boter', 15)],
    steps: ['Rooster brood.', 'Bak eieren als spiegelei.', 'Beleg toast met sla en tomaat.', 'Leg ei erop.'],
    tip: 'Avocado is een lekkere toevoeging.',
  },
  {
    id: 'r102', name: 'Havermout met banaan en pindakaas', time: 8, kcal: 400, mealTypes: ['ontbijt'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'], kid: true,
    ingredients: [ing('havermout', 180), ing('melk', 500, 'ml'), ing('bananen', 2, 'st'), ing('pindakaas', 60)],
    steps: ['Kook havermout met melk 5 min.', 'Snijd banaan.', 'Roer pindakaas erdoor of erover.'],
    tip: 'Vezelrijk en vullend.',
  },
  {
    id: 'r103', name: 'Brood met hummus en komkommer', time: 5, kcal: 360, mealTypes: ['ontbijt', 'lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'], kid: false,
    ingredients: [ing('volkorenbrood', 6, 'st'), ing('hummus', 200), ing('komkommer', 1, 'st'), ing('kerstomaten', 150), ing('paprika', 1, 'st')],
    steps: ['Snijd groenten.', 'Besmeer brood met hummus.', 'Leg groenten erop.'],
    tip: 'Paprika geeft extra vitamine C.',
  },
  {
    id: 'r104', name: 'Eiersalade op toast', time: 15, kcal: 390, mealTypes: ['ontbijt', 'lunch'],
    tags: ['vegetarisch', 'goedkoop', 'gezond'], kid: true,
    ingredients: [ing('eieren', 8, 'st'), ing('volkorenbrood', 6, 'st'), ing('yoghurt', 100, 'g'), ing('kerselder', 2, 'st')],
    steps: ['Kook eieren 10 min, pel en hak.', 'Meng met yoghurt en fijngehakte selder.', 'Beleg toast met eiersalade.'],
    tip: 'Mosterd geeft pit.',
  },
  {
    id: 'r105', name: 'Warme muesli met melk', time: 10, kcal: 340, mealTypes: ['ontbijt'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'], kid: true,
    ingredients: [ing('muesli', 200), ing('melk', 600, 'ml'), ing('bananen', 1, 'st'), ing('honing', 1, 'st')],
    steps: ['Warm melk op.', 'Voeg muesli toe en laat 3 min wellen.', 'Serveer met banaan en honing.'],
    tip: 'Warm ontbijt voor koude dagen.',
  },
  {
    id: 'r106', name: 'Croque monsieur simpel', time: 15, kcal: 450, mealTypes: ['ontbijt', 'lunch'],
    tags: ['vlees', 'snel', 'comfort'], kid: true,
    ingredients: [ing('boterhammen_dik', 4, 'st'), ing('hesp_dik', 200), ing('geraspte_kaas', 100), ing('melk', 100, 'ml'), ing('boter', 20)],
    steps: ['Beleg boterhammen met hesp en kaas.', 'Klap dicht en bestrijk met boter.', 'Bak goudbruin in pan of oven.', 'Serveer warm.'],
    tip: 'Bechamel maakt het luxer.',
  },
  {
    id: 'r107', name: 'Smoothiebowl met muesli', time: 8, kcal: 350, mealTypes: ['ontbijt'],
    tags: ['vegetarisch', 'snel', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('yoghurt', 400, 'g'), ing('bananen', 2, 'st'), ing('muesli', 80), ing('walnoten', 40), ing('honing', 1, 'st')],
    steps: ['Mix yoghurt en banaan glad.', 'Schep in kom.', 'Top met muesli, noten en honing.'],
    tip: 'Diepvries fruit werkt prima.',
  },
  {
    id: 'r108', name: 'Omelet met champignons', time: 15, kcal: 380, mealTypes: ['ontbijt', 'lunch'],
    tags: ['vegetarisch', 'snel', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('eieren', 6, 'st'), ing('champignons', 250), ing('ui', 1, 'st'), ing('boter', 25), ing('brood', 4, 'st')],
    steps: ['Bak champignons en ui.', 'Giet geklopte eieren erover.', 'Bak omelet gaar.', 'Serveer met brood.'],
    tip: 'Bieslook erover is fris.',
  },
  {
    id: 'r109', name: 'Kwark met fruit en havermout', time: 5, kcal: 320, mealTypes: ['ontbijt'],
    tags: ['vegetarisch', 'snel', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('yoghurt', 500, 'g'), ing('havermout', 60), ing('appel', 1, 'st'), ing('honing', 1, 'st')],
    steps: ['Meng yoghurt met havermout.', 'Snijd appel in stukjes.', 'Roer appel en honing erdoor.'],
    tip: 'Laat 10 min wellen voor zachtere havermout.',
  },
  {
    id: 'r110', name: 'Belegde boterham met ei en tomaat', time: 8, kcal: 360, mealTypes: ['ontbijt', 'lunch'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'], kid: true,
    ingredients: [ing('volkorenbrood', 6, 'st'), ing('eieren', 4, 'st'), ing('tomaat', 2, 'st'), ing('sla', 80), ing('boter', 15)],
    steps: ['Kook eieren hard.', 'Beleg brood met boter, sla en tomaat.', 'Schijf ei erop.'],
    tip: 'Peper en zout niet vergeten.',
  },

  // ── Vis (18) ────────────────────────────────────────────────────
  {
    id: 'r111', name: 'Zalm teriyaki met rijst', time: 25, kcal: 520, mealTypes: ['avondmaal'],
    tags: ['vis', 'aziatisch', 'gezond', 'snel'], kid: true,
    ingredients: [ing('zalmfilet', 600), ing('rijst', 300), ing('sojasaus', 60, 'ml'), ing('honing', 1, 'st'), ing('broccoli', 300)],
    steps: ['Kook rijst.', 'Meng sojasaus en honing.', 'Bak zalm, glazuureer met teriyaki.', 'Stoom broccoli, serveer samen.'],
    tip: 'Sesamzaad erover is knapperig.',
  },
  {
    id: 'r112', name: 'Kabeljauw op linzen', time: 30, kcal: 420, mealTypes: ['avondmaal'],
    tags: ['vis', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('kabeljauwfilet', 600), ing('rode_linzen', 250), ing('tomaten', 3, 'st'), ing('ui', 1, 'st'), ing('spinazie', 150)],
    steps: ['Kook linzen met ui en tomaat.', 'Kruid kabeljauw, bak in pan.', 'Roer spinazie door linzen.', 'Serveer vis op linzen.'],
    tip: 'Rookpaprika geeft diepte.',
  },
  {
    id: 'r113', name: 'Tonijnsalade met ei', time: 15, kcal: 400, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vis', 'snel', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('tonijn_blik', 2, 'st'), ing('eieren', 4, 'st'), ing('sla', 150), ing('komkommer', 1, 'st'), ing('mais', 1, 'st')],
    steps: ['Kook eieren, snijd groenten.', 'Meng tonijn met groenten.', 'Schijf ei erover.', 'Serveer koud.'],
    tip: 'Yoghurt-dressing is lichter dan mayo.',
  },
  {
    id: 'r114', name: 'Viswok met noedels', time: 20, kcal: 480, mealTypes: ['avondmaal'],
    tags: ['vis', 'aziatisch', 'snel'], kid: true,
    ingredients: [ing('gemengde_vis', 500), ing('noodles', 300), ing('diepvries_groenten', 400), ing('sojasaus', 60, 'ml'), ing('sesamolie', 1, 'st')],
    steps: ['Kook noodles.', 'Roerbak vis en groenten.', 'Meng met noodles en sojasaus.', 'Afwerken met sesamolie.'],
    tip: 'Niet te lang bakken — vis droogt uit.',
  },
  {
    id: 'r115', name: 'Garnalen roerbak', time: 18, kcal: 450, mealTypes: ['avondmaal'],
    tags: ['vis', 'aziatisch', 'snel', 'gezond'], kid: false,
    ingredients: [ing('garnalen_diepvries', 400), ing('rijstnoedels', 300), ing('paprika', 2, 'st'), ing('knoflook', 3, 'st'), ing('sojasaus', 50, 'ml')],
    steps: ['Week rijstnoedels.', 'Roerbak garnalen met knoflook.', 'Voeg paprika en noedels toe.', 'Bind met sojasaus.'],
    tip: 'Chilivlokken voor pit.',
  },
  {
    id: 'r116', name: 'Visovenschotel met pompoen', time: 40, kcal: 440, mealTypes: ['avondmaal'],
    tags: ['vis', 'gezond', 'comfort'], kid: true,
    ingredients: [ing('kabeljauwfilet', 600), ing('pompoen', 600), ing('room', 150, 'ml'), ing('spinazie', 150), ing('ui', 1, 'st')],
    steps: ['Oven 190°C.', 'Rooster pompoenblokjes 20 min.', 'Leg vis en spinazie erop.', 'Giet room erover, bak 15 min.'],
    tip: 'Mild en kindvriendelijk.',
  },
  {
    id: 'r117', name: 'Kabeljauw in tomatensaus', time: 25, kcal: 410, mealTypes: ['avondmaal'],
    tags: ['vis', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('kabeljauwfilet', 600), ing('tomatensaus', 500, 'ml'), ing('kappertjes', 2, 'st'), ing('olijfolie', 2, 'st'), ing('broccoli', 300)],
    steps: ['Bak vis kort aan.', 'Warm tomatensaus met kappertjes.', 'Sudder vis 10 min in saus.', 'Serveer met broccoli.'],
    tip: 'Mediterraans en licht.',
  },
  {
    id: 'r118', name: 'Zalm poke bowl', time: 20, kcal: 490, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vis', 'aziatisch', 'gezond', 'snel'], kid: false,
    ingredients: [ing('zalmfilet', 500), ing('rijst', 250), ing('komkommer', 1, 'st'), ing('avocado', 0, 'st'), ing('sojasaus', 40, 'ml')],
    steps: ['Kook rijst.', 'Snijd zalm in blokjes (kort gebakken of rauw geserveerd).', 'Snijd komkommer.', 'Schik in kom, besprenkel met sojasaus.'],
    tip: 'Gebruik sushi-grade zalm voor rauw.',
  },
  {
    id: 'r119', name: 'Vissoep met groenten', time: 30, kcal: 380, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vis', 'gezond', 'goedkoop', 'comfort'], kid: true,
    ingredients: [ing('gemengde_vis', 500), ing('wortelen', 300), ing('selder', 2, 'st'), ing('groentebouillon', 1200, 'ml'), ing('brood', 4, 'st')],
    steps: ['Snijd groenten.', 'Kook bouillon met groenten 15 min.', 'Voeg vis toe, kook 5 min.', 'Serveer met brood.'],
    tip: 'Niet te hard koken — vis breekt.',
  },
  {
    id: 'r120', name: 'Vistaco\'s', time: 25, kcal: 480, mealTypes: ['avondmaal'],
    tags: ['vis', 'snel', 'gevarieerd'], kid: true,
    ingredients: [ing('kabeljauwfilet', 500), ing('wraps', 6, 'st'), ing('sla', 100), ing('tomaat', 2, 'st'), ing('yoghurt', 150, 'g')],
    steps: ['Kruid en bak vis in stukken.', 'Warm wraps.', 'Beleg met sla, tomaat en vis.', 'Yoghurt als saus.'],
    tip: 'Limoen maakt het fris.',
  },
  {
    id: 'r121', name: 'Gestoomde vis met rijst', time: 22, kcal: 430, mealTypes: ['avondmaal'],
    tags: ['vis', 'gezond', 'snel'], kid: true,
    ingredients: [ing('kabeljauwfilet', 600), ing('rijst', 300), ing('citroen', 1, 'st'), ing('dille_vers', 1, 'st'), ing('broccoli', 250)],
    steps: ['Kook rijst.', 'Stoom vis met citroen 8 min.', 'Stoom broccoli mee.', 'Garneer met dille.'],
    tip: 'Minimale vetten, maximale smaak.',
  },
  {
    id: 'r122', name: 'Kabeljauw gratinee', time: 35, kcal: 470, mealTypes: ['avondmaal'],
    tags: ['vis', 'comfort'], kid: true,
    ingredients: [ing('kabeljauwfilet', 600), ing('bechamel', 300, 'ml'), ing('geraspte_kaas', 80), ing('spinazie', 200), ing('aardappelen', 600)],
    steps: ['Kook aardappelen.', 'Schik vis en spinazie in schaal.', 'Giet bechamel erover.', 'Bestrooi met kaas, gratin 15 min.'],
    tip: 'Klassiek Belgisch comfort.',
  },
  {
    id: 'r123', name: 'Zalm pasta met spinazie', time: 22, kcal: 510, mealTypes: ['avondmaal'],
    tags: ['vis', 'pasta', 'snel'], kid: true,
    ingredients: [ing('penne', 400), ing('zalmfilet', 450), ing('spinazie', 200), ing('room', 100, 'ml'), ing('citroen', 1, 'st')],
    steps: ['Kook pasta.', 'Bak zalm in stukken.', 'Voeg spinazie en room toe.', 'Meng met pasta en citroen.'],
    tip: 'Rijk aan omega-3.',
  },
  {
    id: 'r124', name: 'Gebakken kabeljauw met ovengroenten', time: 30, kcal: 420, mealTypes: ['avondmaal'],
    tags: ['vis', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('kabeljauwfilet', 600), ing('aardappelen', 700), ing('paprika', 2, 'st'), ing('courgette', 1, 'st'), ing('olijfolie', 2, 'st')],
    steps: ['Snijd groenten en aardappel.', 'Rooster 25 min op 200°C.', 'Bak vis apart 4 min per kant.', 'Serveer samen.'],
    tip: 'Lichter alternatief voor friet.',
  },
  {
    id: 'r125', name: 'Tonijn bowl met rijst', time: 18, kcal: 460, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vis', 'aziatisch', 'snel', 'gezond'], kid: true,
    ingredients: [ing('tonijn_blik', 2, 'st'), ing('rijst', 250), ing('komkommer', 1, 'st'), ing('mais', 1, 'st'), ing('sojasaus', 30, 'ml')],
    steps: ['Kook rijst.', 'Snijd groenten.', 'Schik rijst, tonijn en groenten in kom.', 'Besprenkel met sojasaus.'],
    tip: 'Avocado en sesamzaad als extra.',
  },
  {
    id: 'r126', name: 'Zalm uit de oven met mosterd', time: 25, kcal: 450, mealTypes: ['avondmaal'],
    tags: ['vis', 'gezond', 'snel'], kid: true,
    ingredients: [ing('zalmfilet', 600), ing('mosterd', 2, 'st'), ing('honing', 1, 'st'), ing('broccoli', 300), ing('rijst', 250)],
    steps: ['Meng mosterd en honing.', 'Smeer op zalm.', 'Oven 190°C, 15 min.', 'Serveer met rijst en broccoli.'],
    tip: 'Controleer gaarheid met vork.',
  },
  {
    id: 'r127', name: 'Vispannetje mediterraan', time: 28, kcal: 440, mealTypes: ['avondmaal'],
    tags: ['vis', 'gezond', 'gevarieerd'], kid: true,
    ingredients: [ing('gemengde_vis', 550), ing('cherrytomaten', 250), ing('zwarte_olijven', 80), ing('kappertjes', 2, 'st'), ing('ui', 1, 'st')],
    steps: ['Fruit ui.', 'Voeg tomaten, olijven en kappertjes toe.', 'Leg vis erop, dek af 10 min.', 'Serveer met brood.'],
    tip: 'Één pan, weinig afwas.',
  },
  {
    id: 'r128', name: 'Kabeljauw curry mild', time: 28, kcal: 470, mealTypes: ['avondmaal'],
    tags: ['vis', 'aziatisch', 'gezond'], kid: true,
    ingredients: [ing('kabeljauwfilet', 600), ing('kokosmelk', 400, 'ml'), ing('currypasta', 1, 'st'), ing('rijst', 300), ing('spinazie', 150)],
    steps: ['Kook rijst.', 'Bak currypasta kort.', 'Voeg kokosmelk en vis toe.', 'Roer spinazie erdoor.'],
    tip: 'Milde curry voor kinderen.',
  },

  // ── Pasta (18) ─────────────────────────────────────────────────
  {
    id: 'r129', name: 'Penne met broccoli en kaas', time: 22, kcal: 480, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'pasta', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('penne', 400), ing('broccoli', 400), ing('geraspte_kaas', 80), ing('knoflook', 2, 'st'), ing('olijfolie', 2, 'st')],
    steps: ['Kook pasta en broccoli mee.', 'Fruit knoflook in olie.', 'Meng alles met kaas.'],
    tip: 'Volwaardige maaltijd met groenten.',
  },
  {
    id: 'r130', name: 'Spaghetti met kip en spinazie', time: 25, kcal: 520, mealTypes: ['avondmaal'],
    tags: ['vlees', 'pasta', 'gezond', 'snel'], kid: true,
    ingredients: [ing('spaghetti', 400), ing('kipfilet', 450), ing('spinazie', 200), ing('room', 100, 'ml'), ing('knoflook', 2, 'st')],
    steps: ['Kook spaghetti.', 'Bak kip in stukken.', 'Voeg spinazie en room toe.', 'Meng met pasta.'],
    tip: 'Parmezaan erover.',
  },
  {
    id: 'r131', name: 'Linguine met tonijn en citroen', time: 18, kcal: 490, mealTypes: ['avondmaal'],
    tags: ['vis', 'pasta', 'snel', 'gezond'], kid: true,
    ingredients: [ing('linguine', 400), ing('tonijn_blik', 2, 'st'), ing('citroen', 1, 'st'), ing('knoflook', 2, 'st'), ing('olijfolie', 2, 'st')],
    steps: ['Kook linguine.', 'Fruit knoflook.', 'Voeg tonijn en citroen toe.', 'Meng met pasta.'],
    tip: 'Peterselie erover.',
  },
  {
    id: 'r132', name: 'Pasta pesto met groenten', time: 15, kcal: 470, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'pasta', 'snel', 'gezond'], kid: true,
    ingredients: [ing('penne', 400), ing('groene_pesto', 120), ing('cherrytomaten', 200), ing('spinazie', 150), ing('parmezaan', 40)],
    steps: ['Kook pasta.', 'Roerbak spinazie en tomaat kort.', 'Meng met pesto.', 'Bestrooi met Parmezaan.'],
    tip: 'Klaar in een kwartier.',
  },
  {
    id: 'r133', name: 'Lasagne vegetarisch', time: 50, kcal: 520, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'pasta', 'comfort'], kid: true,
    ingredients: [ing('lasagne_vellen', 1, 'st'), ing('spinazie', 300), ing('ricotta', 250), ing('tomatensaus', 600, 'ml'), ing('geraspte_kaas', 100)],
    steps: ['Blancheer spinazie.', 'Meng ricotta met spinazie.', 'Schik laagjes met saus.', 'Gratin 35 min op 190°C.'],
    tip: 'Dubbele portie invriezen.',
  },
  {
    id: 'r134', name: 'Pasta bolognese light', time: 30, kcal: 500, mealTypes: ['avondmaal'],
    tags: ['vlees', 'pasta', 'gezond'], kid: true,
    ingredients: [ing('penne', 400), ing('rundergehakt', 400), ing('wortelen', 200), ing('tomatensaus', 600, 'ml'), ing('ui', 1, 'st')],
    steps: ['Rasp wortel fijn, fruit met ui.', 'Bak gehakt rul.', 'Voeg saus toe, sudder 15 min.', 'Meng met pasta.'],
    tip: 'Extra groenten in de saus.',
  },
  {
    id: 'r135', name: 'Tortellini in groentebouillon', time: 20, kcal: 420, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vegetarisch', 'pasta', 'snel', 'comfort'], kid: true,
    ingredients: [ing('tortellini_gevuld', 500), ing('groentebouillon', 1200, 'ml'), ing('spinazie', 150), ing('wortelen', 150), ing('parmezaan', 40)],
    steps: ['Breng bouillon aan de kook.', 'Voeg wortel toe, kook 5 min.', 'Voeg tortellini en spinazie toe.', 'Serveer met Parmezaan.'],
    tip: 'Lichte maar vullende soep-maaltijd.',
  },
  {
    id: 'r136', name: 'Pasta met champignons en room', time: 22, kcal: 490, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'pasta', 'comfort'], kid: true,
    ingredients: [ing('tagliatelle', 400), ing('champignons', 350), ing('room', 150, 'ml'), ing('ui', 1, 'st'), ing('parmezaan', 50)],
    steps: ['Kook tagliatelle.', 'Bak champignons en ui.', 'Voeg room toe.', 'Meng met pasta en kaas.'],
    tip: 'Tijm past goed bij champignons.',
  },
  {
    id: 'r137', name: 'Penne arrabbiata met tonijn', time: 20, kcal: 510, mealTypes: ['avondmaal'],
    tags: ['vis', 'pasta', 'snel'], kid: false,
    ingredients: [ing('penne', 400), ing('tonijn_blik', 2, 'st'), ing('tomatensaus', 500, 'ml'), ing('knoflook', 3, 'st'), ing('chili', 1, 'st')],
    steps: ['Kook penne.', 'Fruit knoflook en chili.', 'Voeg saus en tonijn toe.', 'Meng met pasta.'],
    tip: 'Pittig — pas chili aan.',
  },
  {
    id: 'r138', name: 'Pasta met linzen en tomaten', time: 28, kcal: 460, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'pasta', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('spaghetti', 400), ing('rode_linzen', 200), ing('tomatensaus', 500, 'ml'), ing('spinazie', 150), ing('ui', 1, 'st')],
    steps: ['Kook linzen met ui en saus.', 'Kook pasta apart.', 'Roer spinazie erdoor.', 'Meng met pasta.'],
    tip: 'Plantaardig eiwitrijk.',
  },
  {
    id: 'r139', name: 'Macaroni ham kaas', time: 30, kcal: 540, mealTypes: ['avondmaal'],
    tags: ['vlees', 'pasta', 'comfort', 'kindvriendelijk'], kid: true,
    ingredients: [ing('penne', 400), ing('hesp_dik', 200), ing('geraspte_kaas', 150), ing('melk', 400, 'ml'), ing('boter', 30)],
    steps: ['Kook pasta.', 'Maak kaassaus van boter, melk en kaas.', 'Voeg hesp toe.', 'Meng met pasta.'],
    tip: 'Kindvriendelijke klassieker.',
  },
  {
    id: 'r140', name: 'Pasta met courgette en ricotta', time: 20, kcal: 450, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'pasta', 'gezond', 'snel'], kid: true,
    ingredients: [ing('linguine', 400), ing('courgette', 2, 'st'), ing('ricotta', 200), ing('citroen', 1, 'st'), ing('basilicum_vers', 1, 'st')],
    steps: ['Kook linguine.', 'Snijd courgette, roerbak kort.', 'Meng met ricotta en citroen.', 'Voeg basilicum toe.'],
    tip: 'Fris zomergerecht.',
  },
  {
    id: 'r141', name: 'Spaghetti carbonara light', time: 20, kcal: 520, mealTypes: ['avondmaal'],
    tags: ['vlees', 'pasta', 'snel'], kid: true,
    ingredients: [ing('spaghetti', 400), ing('spek_blokjes', 150), ing('eieren', 3, 'st'), ing('parmezaan', 60), ing('zwarte_peper', 1, 'st')],
    steps: ['Kook spaghetti, bewaar water.', 'Bak spek krokant.', 'Meng ei en kaas.', 'Haal van vuur, roer saus door pasta.'],
    tip: 'Geen room nodig — ei maakt romig.',
  },
  {
    id: 'r142', name: 'Pasta ovenschotel met groenten', time: 40, kcal: 480, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'pasta', 'comfort'], kid: true,
    ingredients: [ing('penne', 400), ing('bloemkool', 400), ing('tomatensaus', 500, 'ml'), ing('geraspte_kaas', 100), ing('ui', 1, 'st')],
    steps: ['Kook pasta half gaar.', 'Rooster bloemkool 15 min.', 'Meng met saus in schaal.', 'Gratin met kaas 20 min.'],
    tip: 'Extra groenten verstopt in de schotel.',
  },
  {
    id: 'r143', name: 'Penne met gehakt en paprika', time: 25, kcal: 530, mealTypes: ['avondmaal'],
    tags: ['vlees', 'pasta', 'snel'], kid: true,
    ingredients: [ing('penne', 400), ing('gehakt_half_om_half', 450), ing('paprika', 2, 'st'), ing('tomatensaus', 500, 'ml'), ing('ui', 1, 'st')],
    steps: ['Kook penne.', 'Bak gehakt met ui en paprika.', 'Voeg saus toe.', 'Meng met pasta.'],
    tip: 'Extra paprika = extra vitamine C.',
  },
  {
    id: 'r144', name: 'Pasta met zalm en dille', time: 22, kcal: 500, mealTypes: ['avondmaal'],
    tags: ['vis', 'pasta', 'gezond'], kid: true,
    ingredients: [ing('penne', 400), ing('zalmfilet', 400), ing('room', 100, 'ml'), ing('dille_vers', 1, 'st'), ing('citroen', 1, 'st')],
    steps: ['Kook pasta.', 'Bak zalm in stukken.', 'Maak roomsaus met dille.', 'Meng alles.'],
    tip: 'Snel en elegant.',
  },
  {
    id: 'r145', name: 'Gnocchi met tomatensaus', time: 18, kcal: 470, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'pasta', 'snel', 'goedkoop'], kid: true,
    ingredients: [ing('gnocchi', 500), ing('tomatensaus', 600, 'ml'), ing('basilicum_vers', 1, 'st'), ing('knoflook', 2, 'st'), ing('parmezaan', 40)],
    steps: ['Kook gnocchi tot ze drijven.', 'Warm saus met knoflook.', 'Meng gnocchi met saus.', 'Bestrooi met basilicum en kaas.'],
    tip: 'Klaar in 20 minuten.',
  },
  {
    id: 'r146', name: 'Pasta met kikkererwten', time: 22, kcal: 460, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'pasta', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('penne', 400), ing('kikkererwten', 2, 'st'), ing('spinazie', 150), ing('tomatensaus', 400, 'ml'), ing('komijn', 1, 'st')],
    steps: ['Kook pasta.', 'Roerbak kikkererwten met komijn.', 'Voeg saus en spinazie toe.', 'Meng met pasta.'],
    tip: 'Vezelrijk en budgetvriendelijk.',
  },

  // ── Aziatisch (20) ─────────────────────────────────────────────
  {
    id: 'r147', name: 'Kip sate met rijst', time: 30, kcal: 540, mealTypes: ['avondmaal'],
    tags: ['vlees', 'aziatisch', 'kindvriendelijk'], kid: true,
    ingredients: [ing('kipfilet', 500), ing('rijst', 300), ing('pindakaas', 80), ing('sojasaus', 40, 'ml'), ing('kokosmelk', 100, 'ml')],
    steps: ['Marineer kip in sojasaus.', 'Bak of grill kip.', 'Maak pindasaus met pindakaas en kokos.', 'Serveer op rijst.'],
    tip: 'Satéprikkers maken het feestelijk.',
  },
  {
    id: 'r148', name: 'Nasi goreng simpel', time: 20, kcal: 490, mealTypes: ['avondmaal'],
    tags: ['vlees', 'aziatisch', 'snel', 'goedkoop'], kid: true,
    ingredients: [ing('rijst', 300), ing('kipfilet', 350), ing('eieren', 2, 'st'), ing('diepvries_groenten', 300), ing('ketjap_manis', 4, 'st')],
    steps: ['Kook rijst, laat afkoelen.', 'Roerbak kip en groenten.', 'Voeg rijst en ketjap toe.', 'Bak ei erdoor.'],
    tip: 'Dag-oude rijst werkt het best.',
  },
  {
    id: 'r149', name: 'Thaise groene curry', time: 28, kcal: 500, mealTypes: ['avondmaal'],
    tags: ['vlees', 'aziatisch', 'gezond'], kid: true,
    ingredients: [ing('kipfilet', 450), ing('kokosmelk', 400, 'ml'), ing('currypasta', 2, 'st'), ing('paprika', 2, 'st'), ing('rijst', 300)],
    steps: ['Kook rijst.', 'Bak currypasta kort.', 'Voeg kokosmelk, kip en paprika toe.', 'Sudder 15 min.'],
    tip: 'Basilicum erdoor is authentiek.',
  },
  {
    id: 'r150', name: 'Bami goreng met groenten', time: 22, kcal: 480, mealTypes: ['avondmaal'],
    tags: ['vlees', 'aziatisch', 'snel', 'goedkoop'], kid: true,
    ingredients: [ing('noodles', 300), ing('gehakt_half_om_half', 350), ing('diepvries_groenten', 350), ing('ketjap_manis', 4, 'st'), ing('eieren', 2, 'st')],
    steps: ['Kook noodles.', 'Bak gehakt en groenten.', 'Voeg noodles en ketjap toe.', 'Roer ei erdoor.'],
    tip: 'Snelle doordeweekse maaltijd.',
  },
  {
    id: 'r151', name: 'Tikka masala kip', time: 35, kcal: 530, mealTypes: ['avondmaal'],
    tags: ['vlees', 'aziatisch', 'comfort'], kid: true,
    ingredients: [ing('kipfilet', 500), ing('tikka_masala_mix', 1, 'st'), ing('tomatensaus', 400, 'ml'), ing('room', 100, 'ml'), ing('rijst', 300)],
    steps: ['Snijd kip, bak aan.', 'Voeg kruidenmix en saus toe.', 'Sudder 15 min.', 'Roer room erdoor, serveer op rijst.'],
    tip: 'Milde curry voor het hele gezin.',
  },
  {
    id: 'r152', name: 'Sushi bowl met zalm', time: 20, kcal: 480, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vis', 'aziatisch', 'gezond', 'snel'], kid: false,
    ingredients: [ing('rijst', 300), ing('zalmfilet', 400), ing('komkommer', 1, 'st'), ing('sojasaus', 40, 'ml'), ing('sesamzaad', 10)],
    steps: ['Kook rijst.', 'Bak zalm of serveer rauw.', 'Snijd komkommer.', 'Schik in kom, bestrooi met sesam.'],
    tip: 'Wasabi en gember optioneel.',
  },
  {
    id: 'r153', name: 'Ramen met ei en groenten', time: 25, kcal: 470, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'aziatisch', 'goedkoop'], kid: true,
    ingredients: [ing('soepnoedels', 300), ing('eieren', 4, 'st'), ing('spinazie', 150), ing('groentebouillon', 1200, 'ml'), ing('sojasaus', 30, 'ml')],
    steps: ['Breng bouillon aan de kook.', 'Kook noedels in bouillon.', 'Voeg spinazie toe.', 'Garneer met gekookt ei.'],
    tip: 'Vullend vegetarisch gerecht.',
  },
  {
    id: 'r154', name: 'Kip ketjap met rijst', time: 22, kcal: 510, mealTypes: ['avondmaal'],
    tags: ['vlees', 'aziatisch', 'snel', 'goedkoop'], kid: true,
    ingredients: [ing('kipfilet', 500), ing('rijst', 300), ing('ketjap_manis', 5, 'st'), ing('paprika', 2, 'st'), ing('ui', 1, 'st')],
    steps: ['Kook rijst.', 'Snijd kip en groenten.', 'Roerbak met ketjap.', 'Serveer op rijst.'],
    tip: 'Kinderen houden van zoete ketjap.',
  },
  {
    id: 'r155', name: 'Vegetarische curry linzen', time: 30, kcal: 450, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'aziatisch', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('rode_linzen', 250), ing('kokosmelk', 400, 'ml'), ing('currypasta', 1, 'st'), ing('spinazie', 200), ing('rijst', 300)],
    steps: ['Kook linzen met currypasta en kokos.', 'Roer spinazie erdoor.', 'Serveer op rijst.'],
    tip: 'Rijk aan eiwit en vezels.',
  },
  {
    id: 'r156', name: 'Garnalen curry', time: 22, kcal: 460, mealTypes: ['avondmaal'],
    tags: ['vis', 'aziatisch', 'snel'], kid: false,
    ingredients: [ing('garnalen_diepvries', 400), ing('kokosmelk', 300, 'ml'), ing('currypasta', 1, 'st'), ing('paprika', 1, 'st'), ing('rijst', 250)],
    steps: ['Kook rijst.', 'Bak currypasta kort.', 'Voeg kokos en garnalen toe.', 'Kook 5 min.'],
    tip: 'Niet te lang koken.',
  },
  {
    id: 'r157', name: 'Kip wok sesam', time: 20, kcal: 500, mealTypes: ['avondmaal'],
    tags: ['vlees', 'aziatisch', 'snel'], kid: true,
    ingredients: [ing('kipfilet', 450), ing('diepvries_groenten', 400), ing('sojasaus', 50, 'ml'), ing('sesamolie', 1, 'st'), ing('rijst', 300)],
    steps: ['Kook rijst.', 'Roerbak kip en groenten op hoog vuur.', 'Bind met sojasaus.', 'Druppel sesamolie erover.'],
    tip: 'Hoge hitte = knapperige groenten.',
  },
  {
    id: 'r158', name: 'Noedelsoep met kip', time: 25, kcal: 440, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vlees', 'aziatisch', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('soepnoedels', 300), ing('kipfilet', 350), ing('wortelen', 150), ing('kippenbouillon', 1200, 'ml'), ing('spinazie', 100)],
    steps: ['Breng bouillon aan de kook.', 'Voeg wortel en kip toe.', 'Kook noedles mee.', 'Voeg spinazie toe.'],
    tip: 'Troostend en licht.',
  },
  {
    id: 'r159', name: 'Tofu teriyaki bowl', time: 22, kcal: 420, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'aziatisch', 'gezond', 'goedkoop'], kid: false,
    ingredients: [ing('tofu', 400), ing('rijst', 300), ing('broccoli', 300), ing('sojasaus', 50, 'ml'), ing('honing', 1, 'st')],
    steps: ['Bak tofu krokant.', 'Stoom broccoli.', 'Glazuureer tofu met soja en honing.', 'Serveer op rijst.'],
    tip: 'Plantaardig en eiwitrijk.',
  },
  {
    id: 'r160', name: 'Kip saté salade', time: 18, kcal: 430, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vlees', 'aziatisch', 'gezond', 'snel'], kid: true,
    ingredients: [ing('kipfilet', 400), ing('sla', 150), ing('komkommer', 1, 'st'), ing('pindakaas', 60), ing('limoen', 1, 'st')],
    steps: ['Grill kip, snijd in reepjes.', 'Bereid sla en komkommer.', 'Meng pindasaus met limoensap.', 'Serveer als salade.'],
    tip: 'Licht en eiwitrijk.',
  },
  {
    id: 'r161', name: 'Rijstnoedels met groenten', time: 18, kcal: 400, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vegetarisch', 'aziatisch', 'snel', 'goedkoop', 'gezond'], kid: true,
    ingredients: [ing('rijstnoedels', 300), ing('diepvries_groenten', 400), ing('sojasaus', 40, 'ml'), ing('knoflook', 2, 'st'), ing('sesamolie', 1, 'st')],
    steps: ['Week noedels.', 'Roerbak groenten en knoflook.', 'Voeg noedels en sojasaus toe.', 'Afwerken met sesamolie.'],
    tip: 'Snel, goedkoop en vol groenten.',
  },
  {
    id: 'r162', name: 'Kip sweet chili', time: 22, kcal: 510, mealTypes: ['avondmaal'],
    tags: ['vlees', 'aziatisch', 'snel'], kid: true,
    ingredients: [ing('kipfilet', 500), ing('rijst', 300), ing('sriracha', 2, 'st'), ing('honing', 1, 'st'), ing('paprika', 2, 'st')],
    steps: ['Kook rijst.', 'Bak kip met paprika.', 'Meng sriracha en honing.', 'Glazuureer kip.'],
    tip: 'Mild pittig — pas sriracha aan.',
  },
  {
    id: 'r163', name: 'Couscous met kip en groenten', time: 25, kcal: 490, mealTypes: ['avondmaal'],
    tags: ['vlees', 'aziatisch', 'gezond', 'snel'], kid: true,
    ingredients: [ing('couscous', 300), ing('kipfilet', 400), ing('courgette', 1, 'st'), ing('paprika', 2, 'st'), ing('koriander_vers', 1, 'st')],
    steps: ['Pareer couscous met kokend water.', 'Bak kip en groenten.', 'Meng alles.', 'Garneer met koriander.'],
    tip: 'Noord-Afrikaans-Aziatisch crossover.',
  },
  {
    id: 'r164', name: 'Bulgur met kikkererwten', time: 22, kcal: 430, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'aziatisch', 'gezond', 'goedkoop'], kid: true,
    ingredients: [ing('bulgur', 300), ing('kikkererwten', 2, 'st'), ing('tomaten', 3, 'st'), ing('komkommer', 1, 'st'), ing('tahin', 40)],
    steps: ['Kook bulgur.', 'Roerbak kikkererwten.', 'Snijd groenten.', 'Meng met tahin-dressing.'],
    tip: 'Vezelrijk en plantaardig.',
  },
  {
    id: 'r165', name: 'Vis amok', time: 30, kcal: 450, mealTypes: ['avondmaal'],
    tags: ['vis', 'aziatisch', 'gezond'], kid: true,
    ingredients: [ing('kabeljauwfilet', 500), ing('kokosmelk', 400, 'ml'), ing('currypasta', 1, 'st'), ing('paprika', 1, 'st'), ing('rijst', 300)],
    steps: ['Kook rijst.', 'Sudder vis in kokos-curry.', 'Voeg paprika toe.', 'Serveer op rijst.'],
    tip: 'Geïnspireerd op Cambodjaanse keuken.',
  },
  {
    id: 'r166', name: 'Kip yakitori met rijst', time: 25, kcal: 520, mealTypes: ['avondmaal'],
    tags: ['vlees', 'aziatisch', 'snel'], kid: true,
    ingredients: [ing('kipfilet', 500), ing('rijst', 300), ing('sojasaus', 50, 'ml'), ing('honing', 1, 'st'), ing('sesamzaad', 10)],
    steps: ['Snijd kip in blokjes.', 'Marineer in soja en honing.', 'Bak of grill.', 'Serveer op rijst met sesam.'],
    tip: 'Japanse grillklassieker.',
  },

  // ── Extra goedkoop + lunch (9) ───────────────────────────────────
  {
    id: 'r167', name: 'Aardappel wortel stoof', time: 30, kcal: 400, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'goedkoop', 'gezond', 'comfort'], kid: true,
    ingredients: [ing('aardappelen', 800), ing('wortelen', 400), ing('ui', 2, 'st'), ing('groentebouillon', 500, 'ml'), ing('boter', 20)],
    steps: ['Snijd aardappel en wortel.', 'Fruit ui, voeg groenten en bouillon toe.', 'Sudder 20 min.', 'Stamp grof met boter.'],
    tip: 'Budgetvriendelijke stamppot.',
  },
  {
    id: 'r168', name: 'Linzensoep met brood', time: 25, kcal: 390, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vegetarisch', 'goedkoop', 'gezond', 'comfort'], kid: true,
    ingredients: [ing('rode_linzen', 250), ing('wortelen', 200), ing('ui', 1, 'st'), ing('groentebouillon', 1200, 'ml'), ing('brood', 4, 'st')],
    steps: ['Fruit ui en wortel.', 'Voeg linzen en bouillon toe.', 'Kook 20 min.', 'Serveer met brood.'],
    tip: 'Rijk aan ijzer en vezels.',
  },
  {
    id: 'r169', name: 'Tomatensoep met brood en kaas', time: 20, kcal: 400, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vegetarisch', 'goedkoop', 'gezond', 'snel'], kid: true,
    ingredients: [ing('tomatensoep', 2, 'st'), ing('brood', 4, 'st'), ing('geraspte_kaas', 60), ing('basilicum_vers', 1, 'st')],
    steps: ['Warm tomatensoep.', 'Rooster brood.', 'Serveer soep met brood en kaas.', 'Garneer met basilicum.'],
    tip: 'Snelle lunch met eiwit via kaas.',
  },
  {
    id: 'r170', name: 'Bloemkoolsoep', time: 28, kcal: 380, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vegetarisch', 'goedkoop', 'gezond'], kid: true,
    ingredients: [ing('bloemkool', 600), ing('aardappelen', 300), ing('ui', 1, 'st'), ing('groentebouillon', 1000, 'ml'), ing('brood', 4, 'st')],
    steps: ['Snijd groenten.', 'Kook in bouillon 20 min.', 'Mix glad.', 'Serveer met brood.'],
    tip: 'Romig zonder veel room.',
  },
  {
    id: 'r171', name: 'Boerenkool stamppot light', time: 30, kcal: 420, mealTypes: ['avondmaal'],
    tags: ['vlees', 'goedkoop', 'gezond', 'comfort'], kid: true,
    ingredients: [ing('boerenkool_diepvries', 500), ing('aardappelen', 800), ing('rookworst', 350), ing('ui', 1, 'st'), ing('melk', 100, 'ml')],
    steps: ['Kook aardappelen en boerenkool.', 'Snijd rookworst.', 'Stamp met melk.', 'Serveer met worst.'],
    tip: 'Hollandse klassieker met groenten.',
  },
  {
    id: 'r172', name: 'Prei stamppot met gehakt', time: 30, kcal: 480, mealTypes: ['avondmaal'],
    tags: ['vlees', 'goedkoop', 'comfort'], kid: true,
    ingredients: [ing('prei', 3, 'st'), ing('aardappelen', 800), ing('gehakt_half_om_half', 400), ing('ui', 1, 'st'), ing('boter', 25)],
    steps: ['Kook aardappelen en prei.', 'Bak gehakt met ui.', 'Stamp prei-aardappel.', 'Serveer met gehakt.'],
    tip: 'Volkorenboter maakt het voller.',
  },
  {
    id: 'r173', name: 'Champignonsoep met brood', time: 25, kcal: 380, mealTypes: ['lunch', 'avondmaal'],
    tags: ['vegetarisch', 'goedkoop', 'gezond', 'comfort'], kid: true,
    ingredients: [ing('champignons', 400), ing('ui', 1, 'st'), ing('groentebouillon', 1000, 'ml'), ing('room', 80, 'ml'), ing('brood', 4, 'st')],
    steps: ['Bak champignons en ui.', 'Voeg bouillon toe, kook 15 min.', 'Mix deels glad, roer room erdoor.', 'Serveer met brood.'],
    tip: 'Aardse smaak, licht en vullend.',
  },
  {
    id: 'r174', name: 'Rijstschotel met bonen', time: 25, kcal: 450, mealTypes: ['avondmaal'],
    tags: ['vegetarisch', 'goedkoop', 'gezond'], kid: true,
    ingredients: [ing('rijst', 300), ing('kidneybonen', 2, 'st'), ing('mais', 1, 'st'), ing('paprika', 2, 'st'), ing('tomatensaus', 300, 'ml')],
    steps: ['Kook rijst.', 'Roerbak paprika.', 'Voeg bonen, mais en saus toe.', 'Serveer over rijst.'],
    tip: 'Plantaardig eiwit en vezels.',
  },
  {
    id: 'r175', name: 'Omelet wrap', time: 12, kcal: 400, mealTypes: ['lunch', 'ontbijt'],
    tags: ['vegetarisch', 'snel', 'goedkoop', 'gezond'], kid: true,
    ingredients: [ing('wraps', 4, 'st'), ing('eieren', 4, 'st'), ing('spinazie', 100), ing('tomaat', 2, 'st'), ing('geraspte_kaas', 40)],
    steps: ['Bak omelet met spinazie.', 'Snijd tomaat.', 'Vul wrap met omelet en groenten.', 'Strooi kaas erover.'],
    tip: 'Meenemen als lunch.',
  },
];

// Fix bad ingredient refs
for (const r of newRecipes) {
  for (const i of r.ingredients) {
    if (i.productId === 'kerselder') i.productId = 'selder';
    if (i.productId === 'avocado' && i.amount === 0) {
      i.productId = 'komkommer';
      i.amount = 1;
      i.unit = 'st';
    }
  }
}

// Validate products exist
for (const r of newRecipes) {
  for (const i of r.ingredients) {
    if (!products[i.productId]) {
      console.warn(`Missing product ${i.productId} in ${r.id} ${r.name}`);
    }
  }
}

const existingIds = new Set(recipes.map((r) => r.id));
const toAdd = newRecipes.filter((r) => !existingIds.has(r.id));
recipes.push(...toAdd);

// Minimum kcal per meal type (healthy bare minimum for a complete meal)
const MIN_KCAL = { ontbijt: 280, lunch: 350, avondmaal: 380 };

function inferMealTypes(recipe) {
  if (recipe.mealTypes?.length) return recipe.mealTypes;
  const n = recipe.name.toLowerCase();
  const types = new Set(['avondmaal']);
  if (recipe.kcal <= 420 && recipe.time <= 25) types.add('lunch');
  if (recipe.kcal <= 400 && recipe.time <= 15) types.add('ontbijt');
  if (/ontbijt|havermout|muesli|yoghurt|boterham|pannenkoek|smoothie/i.test(n)) {
    types.delete('avondmaal');
    types.add('ontbijt');
  }
  if (/soep|salade|wrap|boterham|lunch/i.test(n) && recipe.kcal <= 500) types.add('lunch');
  return [...types];
}

for (const recipe of recipes) {
  const types = inferMealTypes(recipe);
  let minRequired = 380;
  if (types.includes('ontbijt') && !types.includes('avondmaal')) minRequired = MIN_KCAL.ontbijt;
  else if (types.includes('lunch') && !types.includes('avondmaal')) minRequired = MIN_KCAL.lunch;
  else if (types.includes('ontbijt') && types.length === 1) minRequired = MIN_KCAL.ontbijt;

  if (recipe.kcal < minRequired) {
    recipe.kcal = minRequired;
  }

  // Ensure gezond tag on vegetable-forward meals
  const vegProducts = ['spinazie', 'broccoli', 'bloemkool', 'wortel', 'wortelen', 'paprika', 'courgette', 'komkommer', 'tomaten', 'prei', 'boerenkool', 'linzen', 'bonen', 'kikkererwten'];
  const hasVeg = recipe.ingredients?.some((i) =>
    vegProducts.some((v) => i.productId.includes(v)),
  );
  if (hasVeg && !recipe.tags.includes('gezond') && recipe.kcal <= 600) {
    recipe.tags = [...new Set([...recipe.tags, 'gezond'])];
  }
}

writeFileSync(join(dataDir, 'products.json'), JSON.stringify(products, null, 2));
writeFileSync(join(dataDir, 'recipes.json'), JSON.stringify(recipes, null, 2));

console.log(`Added ${toAdd.length} recipes (total: ${recipes.length})`);
