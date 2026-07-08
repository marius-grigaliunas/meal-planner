/**
 * Extracts recipes from SmakelijkPlan.html prototype and generates
 * public/data/products.json and public/data/recipes.json
 */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const htmlPath = process.env.PROTOTYPE || 'C:/Users/Elena/Downloads/SmakelijkPlan.html';

const html = readFileSync(htmlPath, 'utf8');
const dbMatch = html.match(/var DB = \[([\s\S]*?)\];\s*\n\/\/ ═══ NAVIGATIE/);
if (!dbMatch) throw new Error('Could not find DB in prototype HTML');
const db = eval(`[${dbMatch[1]}]`);

/** @type {Record<string, object>} */
const products = {};

function slug(name) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40);
}

function categorize(name) {
  const n = name.toLowerCase();
  if (/diepvries|friet|kroket|deeg|groenten diepvries|boerenkool diepvries|garnalen diepvries/.test(n))
    return 'Diepvries';
  if (/brood|wrap|pita|boterham|croque|taartdeeg|deeg/.test(n)) return 'Brood & Bakkerij';
  if (/wortel|aardappel|paprika|ui|knoflook|spinazie|bloemkool|courgette|champignon|sla|tomaat|komkommer|selder|broccoli|venkel|pompoen|witlof|limoen|citroen|peterselie|dille|basilicum|bieslook|rozemarijn|groenten|kerstomaten|ijsbergsla|olijven/.test(n))
    return 'Groenten & Fruit';
  if (/kip|gehakt|zalm|vis|rookworst|spek|chorizo|hamburger|hesp|biefstuk|garnaal|kabeljauw|stoofvlees|runder/.test(n))
    return 'Vlees & Vis';
  if (/ei|kaas|melk|boter|slagroom|feta|parmezaan|cheddar|bechamel|room|yoghurt|gruy|ricotta|zuur/.test(n))
    return 'Zuivel & Eieren';
  if (/pasta|spaghetti|penne|rijst|linzen|noedel|tortellini|linguine|noodle|wrap|paneermeel|pindakaas/.test(n))
    return 'Droogwaren & Pasta';
  if (/saus|bouillon|ketjap|pesto|olie|azijn|wijn|kokos|curry|kruiden|hummus|mayo|jus|mix|blik|mais|tomaten|gepelde/.test(n))
    return 'Sauzen & Kruiden';
  return 'Overige';
}

function parseQty(qtyStr) {
  const s = qtyStr.toLowerCase().trim();
  const kg = s.match(/([\d.]+)\s*kg/);
  if (kg) return { amount: parseFloat(kg[1]) * 1000, unit: 'g' };
  const g = s.match(/([\d.]+)\s*g/);
  if (g) return { amount: parseFloat(g[1]), unit: 'g' };
  const ml = s.match(/([\d.]+)\s*ml/);
  if (ml) return { amount: parseFloat(ml[1]), unit: 'ml' };
  const l = s.match(/([\d.]+)\s*l(?!\w)/);
  if (l) return { amount: parseFloat(l[1]) * 1000, unit: 'ml' };
  const blik = s.match(/(\d+)\s*blik/);
  if (blik) return { amount: parseInt(blik[1], 10), unit: 'st' };
  const st = s.match(/([\d.]+)\s*st/);
  if (st) return { amount: parseFloat(st[1]), unit: 'st' };
  const teen = s.match(/(\d+)\s*teen/);
  if (teen) return { amount: parseInt(teen[1], 10), unit: 'st' };
  const el = s.match(/(\d+)\s*el/);
  if (el) return { amount: parseInt(el[1], 10), unit: 'st' };
  const bl = s.match(/(\d+)\s*bl/);
  if (bl) return { amount: parseInt(bl[1], 10), unit: 'st' };
  const sneden = s.match(/(\d+)\s*sneden/);
  if (sneden) return { amount: parseInt(sneden[1], 10), unit: 'st' };
  if (s.includes('bos') || s.includes('takje') || s.includes('snufje') || s.includes('grof'))
    return { amount: 1, unit: 'st' };
  if (s.includes('rol')) return { amount: 1, unit: 'st' };
  if (s.includes('hoofd')) return { amount: 1, unit: 'st' };
  return { amount: 1, unit: 'st' };
}

function defaultPack(name, unit) {
  const n = name.toLowerCase();
  if (unit === 'st') {
    if (/ei/.test(n)) return { packAmount: 1, packUnit: 'st', packLabel: '1 stuk' };
    if (/blik|mais|tomaten|kikkererwten/.test(n)) return { packAmount: 1, packUnit: 'st', packLabel: '1 blik' };
    if (/brood|boterham|wrap|pita/.test(n)) return { packAmount: 1, packUnit: 'st', packLabel: '1 stuk' };
    return { packAmount: 1, packUnit: 'st', packLabel: '1 stuk' };
  }
  if (unit === 'ml') {
    if (/bouillon|soep|jus|melk/.test(n)) return { packAmount: 1000, packUnit: 'ml', packLabel: '1 L' };
    return { packAmount: 250, packUnit: 'ml', packLabel: '1 fles (250ml)' };
  }
  // grams
  if (/kipfilet/.test(n)) return { packAmount: 1000, packUnit: 'g', packLabel: '1 pak (1000g)' };
  if (/gehakt|kip|vlees|vis|zalm|biefstuk|spek|worst|hamburger/.test(n))
    return { packAmount: 500, packUnit: 'g', packLabel: '1 pak (500g)' };
  if (/pasta|spaghetti|penne|rijst|noedel|noodle|linguine/.test(n))
    return { packAmount: 500, packUnit: 'g', packLabel: '1 pak (500g)' };
  if (/kaas|boter|room|yoghurt|ricotta|feta/.test(n))
    return { packAmount: 250, packUnit: 'g', packLabel: '1 pak (250g)' };
  if (/aardappel/.test(n)) return { packAmount: 1000, packUnit: 'g', packLabel: '1 zak (1kg)' };
  if (/saus|pesto|pindakaas|hummus/.test(n)) return { packAmount: 400, packUnit: 'g', packLabel: '1 pot (400g)' };
  if (/friet|diepvries|groenten/.test(n)) return { packAmount: 600, packUnit: 'g', packLabel: '1 zak (600g)' };
  return { packAmount: 500, packUnit: 'g', packLabel: '1 pak (500g)' };
}

function ensureProduct(name, qtyStr, price) {
  const id = slug(name);
  if (products[id]) return id;
  const { amount, unit } = parseQty(qtyStr);
  const pack = defaultPack(name, unit);
  products[id] = {
    name: name.replace(/\s*\(.*\)/, '').trim(),
    packAmount: pack.packAmount,
    packUnit: pack.packUnit,
    packLabel: pack.packLabel,
    price: Math.max(price, 0.5),
    category: categorize(name),
    unit,
  };
  return id;
}

const recipes = db.map((r) => ({
  id: `r${String(r.id).padStart(3, '0')}`,
  name: r.name,
  time: r.time,
  kcal: r.kcal,
  tags: r.tags,
  kid: r.kid,
  ingredients: r.ings.map(([name, qty, price]) => {
    const productId = ensureProduct(name, qty, price);
    const { amount, unit } = parseQty(qty);
    return { productId, amount, unit };
  }),
  steps: r.steps,
  tip: r.tip,
}));

// 38 additional recipes (r043–r080)
const extra = [
  { id: 'r043', name: 'Preisoep met spek', time: 30, kcal: 320, tags: ['comfort', 'snel'], kid: true,
    ingredients: [{ productId: 'prei', amount: 3, unit: 'st' }, { productId: 'aardappelen', amount: 400, unit: 'g' }, { productId: 'spek_blokjes', amount: 100, unit: 'g' }, { productId: 'groentebouillon', amount: 1000, unit: 'ml' }, { productId: 'room', amount: 100, unit: 'ml' }],
    steps: ['Snij prei en aardappelen.', 'Bak spek krokant.', 'Fruit prei, voeg aardappelen en bouillon toe.', 'Kook 20 min, mix glad.', 'Roer room erdoor, garneer met spek.'], tip: 'Crème fraîche kan ook.' },
  { id: 'r044', name: 'Kip curry kokos', time: 35, kcal: 540, tags: ['vlees', 'aziatisch'], kid: true,
    ingredients: [{ productId: 'kipfilet', amount: 500, unit: 'g' }, { productId: 'kokosmelk', amount: 400, unit: 'ml' }, { productId: 'currypasta', amount: 2, unit: 'st' }, { productId: 'rijst', amount: 300, unit: 'g' }, { productId: 'paprika', amount: 2, unit: 'st' }],
    steps: ['Kook rijst.', 'Snij kip, bak 5 min.', 'Voeg currypasta en paprika toe.', 'Giet kokosmelk erbij, sudder 15 min.', 'Serveer op rijst.'], tip: 'Mango chutney erbij is lekker.' },
  { id: 'r045', name: 'Erwtensoup met worst', time: 40, kcal: 480, tags: ['comfort', 'vlees'], kid: true,
    ingredients: [{ productId: 'spliterwten', amount: 500, unit: 'g' }, { productId: 'rookworst', amount: 350, unit: 'g' }, { productId: 'ui', amount: 2, unit: 'st' }, { productId: 'selder', amount: 2, unit: 'st' }, { productId: 'groentebouillon', amount: 1500, unit: 'ml' }],
    steps: ['Week erwten 8 uur of gebruik snelle.', 'Fruit ui en selder.', 'Voeg erwten en bouillon toe, kook 45 min.', 'Pureer deels, voeg worst toe.', 'Serveer met roggebrood.'], tip: 'Klassieker in de winter.' },
  { id: 'r046', name: 'Ovenschotel aardappel gehakt', time: 45, kcal: 580, tags: ['vlees', 'comfort'], kid: true,
    ingredients: [{ productId: 'aardappelen', amount: 1000, unit: 'g' }, { productId: 'gehakt_half_om_half', amount: 500, unit: 'g' }, { productId: 'ui', amount: 2, unit: 'st' }, { productId: 'geraspte_kaas', amount: 150, unit: 'g' }, { productId: 'room', amount: 200, unit: 'ml' }],
    steps: ['Schil en snijd aardappelen dun.', 'Bak gehakt met ui.', 'Schik laagjes in schaal.', 'Giet room erover, bestrooi met kaas.', 'Bak 35 min op 200°C.'], tip: 'Ook lekker met paprika ertussen.' },
  { id: 'r047', name: 'Tonijn pasta', time: 20, kcal: 520, tags: ['vis', 'pasta', 'snel'], kid: true,
    ingredients: [{ productId: 'penne', amount: 400, unit: 'g' }, { productId: 'tonijn_blik', amount: 2, unit: 'st' }, { productId: 'tomatensaus', amount: 400, unit: 'ml' }, { productId: 'ui', amount: 1, unit: 'st' }, { productId: 'kappertjes', amount: 2, unit: 'st' }],
    steps: ['Kook pasta.', 'Fruit ui, voeg saus toe.', 'Voeg tonijn en kappertjes toe.', 'Meng met pasta.', 'Serveer direct.'], tip: 'Citroensap maakt het frisser.' },
  { id: 'r048', name: 'Wok groenten tofu', time: 25, kcal: 380, tags: ['vegetarisch', 'aziatisch', 'gezond'], kid: false,
    ingredients: [{ productId: 'tofu', amount: 400, unit: 'g' }, { productId: 'diepvries_groenten', amount: 400, unit: 'g' }, { productId: 'sojasaus', amount: 4, unit: 'st' }, { productId: 'noodles', amount: 300, unit: 'g' }, { productId: 'sesamolie', amount: 1, unit: 'st' }],
    steps: ['Bak tofu krokant.', 'Roerbak groenten.', 'Kook noodles.', 'Meng alles met sojasaus.', 'Afwerken met sesamolie.'], tip: 'Gember en knoflook erbij.' },
  { id: 'r049', name: 'Gehaktbrood met puree', time: 50, kcal: 620, tags: ['vlees', 'comfort'], kid: true,
    ingredients: [{ productId: 'gehakt_half_om_half', amount: 600, unit: 'g' }, { productId: 'aardappelen', amount: 1000, unit: 'g' }, { productId: 'ei', amount: 1, unit: 'st' }, { productId: 'tomatensaus', amount: 400, unit: 'ml' }, { productId: 'ui', amount: 1, unit: 'st' }],
    steps: ['Meng gehakt met ei en ui.', 'Vorm brood, bak 40 min.', 'Kook aardappelen, stamp puree.', 'Warm tomatensaus.', 'Serveer samen.'], tip: 'Mosterd door het gehakt.' },
  { id: 'r050', name: 'Fajita schotel', time: 30, kcal: 550, tags: ['vlees', 'snel'], kid: true,
    ingredients: [{ productId: 'kipfilet', amount: 500, unit: 'g' }, { productId: 'wraps', amount: 8, unit: 'st' }, { productId: 'paprika', amount: 3, unit: 'st' }, { productId: 'ui', amount: 2, unit: 'st' }, { productId: 'zure_room', amount: 150, unit: 'ml' }],
    steps: ['Snij kip en groenten.', 'Roerbak met fajita-kruiden.', 'Warm wraps.', 'Serveer alles apart.', 'Ieder vult zelf.'], tip: 'Guacamole maakt het feestelijker.' },
  { id: 'r051', name: 'Mediterrane pastasalade', time: 20, kcal: 420, tags: ['vegetarisch', 'gezond', 'snel'], kid: true,
    ingredients: [{ productId: 'penne', amount: 400, unit: 'g' }, { productId: 'feta', amount: 200, unit: 'g' }, { productId: 'kerstomaten', amount: 250, unit: 'g' }, { productId: 'komkommer', amount: 1, unit: 'st' }, { productId: 'olijven', amount: 100, unit: 'g' }],
    steps: ['Kook pasta, laat afkoelen.', 'Snij groenten.', 'Meng alles.', 'Besprenkel met olijfolie.', 'Kruimel feta erover.'], tip: 'Ook lekker warm.' },
  { id: 'r052', name: 'Risotto champignons', time: 35, kcal: 490, tags: ['vegetarisch', 'comfort'], kid: true,
    ingredients: [{ productId: 'rijst', amount: 300, unit: 'g' }, { productId: 'champignons', amount: 300, unit: 'g' }, { productId: 'groentebouillon', amount: 1000, unit: 'ml' }, { productId: 'parmezaan', amount: 60, unit: 'g' }, { productId: 'ui', amount: 1, unit: 'st' }],
    steps: ['Fruit ui, voeg rijst toe.', 'Voeg bouillon lepel voor lepel toe.', 'Roerbak champignons apart.', 'Meng erdoor.', 'Roer Parmezaan erin.'], tip: 'Blijf roeren voor romige textuur.' },
  { id: 'r053', name: 'Ovenschotel zalm', time: 35, kcal: 520, tags: ['vis', 'gezond'], kid: true,
    ingredients: [{ productId: 'zalmfilet', amount: 600, unit: 'g' }, { productId: 'courgette', amount: 2, unit: 'st' }, { productId: 'room', amount: 200, unit: 'ml' }, { productId: 'dille_vers', amount: 1, unit: 'st' }, { productId: 'citroen', amount: 1, unit: 'st' }],
    steps: ['Oven 200°C.', 'Schik zalm en courgette.', 'Giet room erover.', 'Bak 25 min.', 'Garneer met dille en citroen.'], tip: 'Asperges ertussen is luxe.' },
  { id: 'r054', name: 'Chili con carne', time: 45, kcal: 580, tags: ['vlees', 'comfort'], kid: false,
    ingredients: [{ productId: 'rundergehakt', amount: 500, unit: 'g' }, { productId: 'kidneybonen', amount: 2, unit: 'st' }, { productId: 'tomatensaus', amount: 700, unit: 'ml' }, { productId: 'ui', amount: 2, unit: 'st' }, { productId: 'rijst', amount: 300, unit: 'g' }],
    steps: ['Bak gehakt rul.', 'Voeg ui en bonen toe.', 'Giet saus erbij, sudder 30 min.', 'Kook rijst.', 'Serveer samen.'], tip: 'Cheddar erover smelt lekker.' },
  { id: 'r055', name: 'Hollandse erwten wortelen', time: 25, kcal: 450, tags: ['vlees', 'comfort', 'kindvriendelijk'], kid: true,
    ingredients: [{ productId: 'doperwten', amount: 500, unit: 'g' }, { productId: 'wortelen', amount: 400, unit: 'g' }, { productId: 'aardappelen', amount: 800, unit: 'g' }, { productId: 'spek_blokjes', amount: 150, unit: 'g' }, { productId: 'ui', amount: 1, unit: 'st' }],
    steps: ['Kook aardappelen.', 'Bak spek en ui.', 'Kook erwten en wortelen.', 'Stamp grof.', 'Meng spek erdoor.'], tip: 'Traditionele Hollandse stamppot.' },
  { id: 'r056', name: 'Pad thai', time: 30, kcal: 560, tags: ['aziatisch', 'snel'], kid: true,
    ingredients: [{ productId: 'noodles', amount: 300, unit: 'g' }, { productId: 'kipfilet', amount: 300, unit: 'g' }, { productId: 'ei', amount: 2, unit: 'st' }, { productId: 'taugé', amount: 150, unit: 'g' }, { productId: 'ketjap_manis', amount: 4, unit: 'st' }],
    steps: ['Week noodles.', 'Bak kip en ei.', 'Roerbak noodles met groenten.', 'Kruid met ketjap.', 'Serveer met pinda\'s.'], tip: 'Limoensap erover.' },
  { id: 'r057', name: 'Oven ratatouille', time: 50, kcal: 320, tags: ['vegetarisch', 'gezond'], kid: true,
    ingredients: [{ productId: 'aubergine', amount: 1, unit: 'st' }, { productId: 'courgette', amount: 2, unit: 'st' }, { productId: 'paprika', amount: 2, unit: 'st' }, { productId: 'tomaten', amount: 4, unit: 'st' }, { productId: 'ui', amount: 2, unit: 'st' }],
    steps: ['Snij groenten.', 'Schik in ovenschotel.', 'Besprenkel met olie en kruiden.', 'Dek af, bak 40 min.', 'Serveer met brood.'], tip: 'Provençaalse klassieker.' },
  { id: 'r058', name: 'Kip ovenschotel mosterd', time: 40, kcal: 510, tags: ['vlees', 'comfort'], kid: true,
    ingredients: [{ productId: 'kipfilet', amount: 600, unit: 'g' }, { productId: 'aardappelen', amount: 800, unit: 'g' }, { productId: 'room', amount: 200, unit: 'ml' }, { productId: 'mosterd', amount: 3, unit: 'st' }, { productId: 'ui', amount: 2, unit: 'st' }],
    steps: ['Schik kip en aardappelen.', 'Meng room met mosterd.', 'Giet over schotel.', 'Bak 35 min.', 'Laat 5 min rusten.'], tip: 'Tijm erbij is lekker.' },
  { id: 'r059', name: 'Visburger', time: 25, kcal: 480, tags: ['vis', 'snel'], kid: true,
    ingredients: [{ productId: 'kabeljauwfilet', amount: 500, unit: 'g' }, { productId: 'hamburgerbroodjes', amount: 4, unit: 'st' }, { productId: 'sla', amount: 4, unit: 'st' }, { productId: 'tomaat', amount: 2, unit: 'st' }, { productId: 'mayonaise', amount: 4, unit: 'st' }],
    steps: ['Maak burgers van vis.', 'Bak 4 min per kant.', 'Toast broodjes.', 'Beleg met sla en tomaat.', 'Serveer met mayo.'], tip: 'Citroenmayo is extra lekker.' },
  { id: 'r060', name: 'Pasta arrabbiata', time: 20, kcal: 450, tags: ['vegetarisch', 'pasta', 'snel'], kid: false,
    ingredients: [{ productId: 'penne', amount: 400, unit: 'g' }, { productId: 'tomatensaus', amount: 700, unit: 'ml' }, { productId: 'knoflook', amount: 4, unit: 'st' }, { productId: 'chili', amount: 1, unit: 'st' }, { productId: 'parmezaan', amount: 50, unit: 'g' }],
    steps: ['Kook pasta.', 'Fruit knoflook en chili.', 'Voeg saus toe, sudder 10 min.', 'Meng met pasta.', 'Bestrooi met kaas.'], tip: 'Pittig — pas chili aan.' },
  { id: 'r061', name: 'Runderlapjes stroganoff', time: 40, kcal: 590, tags: ['vlees', 'comfort'], kid: true,
    ingredients: [{ productId: 'runderstoofvlees', amount: 500, unit: 'g' }, { productId: 'champignons', amount: 250, unit: 'g' }, { productId: 'room', amount: 200, unit: 'ml' }, { productId: 'ui', amount: 2, unit: 'st' }, { productId: 'rijst', amount: 300, unit: 'g' }],
    steps: ['Bak vlees snel bruin.', 'Voeg ui en champignons toe.', 'Blus met room.', 'Sudder 20 min zacht.', 'Serveer op rijst.'], tip: 'Mosterd erdoor is klassiek.' },
  { id: 'r062', name: 'Courgetti bolognese', time: 30, kcal: 380, tags: ['gezond', 'vlees'], kid: true,
    ingredients: [{ productId: 'courgette', amount: 3, unit: 'st' }, { productId: 'rundergehakt', amount: 400, unit: 'g' }, { productId: 'tomatensaus', amount: 500, unit: 'ml' }, { productId: 'ui', amount: 1, unit: 'st' }, { productId: 'geraspte_kaas', amount: 50, unit: 'g' }],
    steps: ['Spiraliseer courgette.', 'Bak gehakt met ui.', 'Voeg saus toe.', 'Roerbak courgetti kort.', 'Serveer met kaas.'], tip: 'Lichter alternatief voor pasta.' },
  { id: 'r063', name: 'Empanada de kip', time: 45, kcal: 520, tags: ['vlees', 'gevarieerd'], kid: true,
    ingredients: [{ productId: 'kipfilet', amount: 400, unit: 'g' }, { productId: 'bladerdeeg', amount: 1, unit: 'st' }, { productId: 'paprika', amount: 2, unit: 'st' }, { productId: 'ui', amount: 1, unit: 'st' }, { productId: 'ei', amount: 1, unit: 'st' }],
    steps: ['Bak kip met groenten.', 'Vul deeg met mengsel.', 'Dichtvouwen, bestrijk met ei.', 'Bak 25 min op 200°C.', 'Serveer warm.'], tip: 'Paprika maakt het kleurrijk.' },
  { id: 'r064', name: 'Gnocchi spinazie', time: 25, kcal: 470, tags: ['vegetarisch', 'pasta', 'snel'], kid: true,
    ingredients: [{ productId: 'gnocchi', amount: 500, unit: 'g' }, { productId: 'spinazie_vers', amount: 200, unit: 'g' }, { productId: 'room', amount: 150, unit: 'ml' }, { productId: 'knoflook', amount: 2, unit: 'st' }, { productId: 'parmezaan', amount: 50, unit: 'g' }],
    steps: ['Kook gnocchi.', 'Fruit knoflook, voeg spinazie toe.', 'Voeg room toe.', 'Meng gnocchi erdoor.', 'Bestrooi met kaas.'], tip: 'Klaar in 25 minuten.' },
  { id: 'r065', name: 'Kabeljauw oven groenten', time: 35, kcal: 400, tags: ['vis', 'gezond'], kid: true,
    ingredients: [{ productId: 'kabeljauwfilet', amount: 600, unit: 'g' }, { productId: 'cherrytomaten', amount: 300, unit: 'g' }, { productId: 'courgette', amount: 1, unit: 'st' }, { productId: 'olijfolie', amount: 2, unit: 'st' }, { productId: 'citroen', amount: 1, unit: 'st' }],
    steps: ['Oven 200°C.', 'Schik vis en groenten.', 'Besprenkel met olie.', 'Bak 20 min.', 'Serveer met citroen.'], tip: 'Mediterraans en licht.' },
  { id: 'r066', name: 'Mac and cheese', time: 30, kcal: 650, tags: ['comfort', 'vegetarisch'], kid: true,
    ingredients: [{ productId: 'penne', amount: 400, unit: 'g' }, { productId: 'geraspte_kaas', amount: 200, unit: 'g' }, { productId: 'melk', amount: 400, unit: 'ml' }, { productId: 'boter', amount: 40, unit: 'g' }, { productId: 'paneermeel', amount: 4, unit: 'st' }],
    steps: ['Kook pasta.', 'Maak kaassaus.', 'Meng pasta en saus.', 'Strooi extra kaas erover.', 'Gratin 10 min.'], tip: 'Kinderfavoriet gegarandeerd.' },
  { id: 'r067', name: 'Paella simpel', time: 45, kcal: 540, tags: ['vis', 'gevarieerd'], kid: true,
    ingredients: [{ productId: 'rijst', amount: 300, unit: 'g' }, { productId: 'garnalen_diepvries', amount: 200, unit: 'g' }, { productId: 'kipfilet', amount: 300, unit: 'g' }, { productId: 'paprika', amount: 2, unit: 'st' }, { productId: 'erwten', amount: 150, unit: 'g' }],
    steps: ['Bak kip en garnalen.', 'Voeg rijst en bouillon toe.', 'Voeg groenten toe.', 'Laat 25 min sudderen.', 'Laat 5 min rusten.'], tip: 'Saffraan is optioneel.' },
  { id: 'r068', name: 'Pita gyros', time: 30, kcal: 560, tags: ['vlees', 'snel'], kid: true,
    ingredients: [{ productId: 'varkensgyros', amount: 500, unit: 'g' }, { productId: 'pitabrood', amount: 4, unit: 'st' }, { productId: 'tomaat', amount: 2, unit: 'st' }, { productId: 'ui', amount: 1, unit: 'st' }, { productId: 'yoghurt', amount: 150, unit: 'ml' }],
    steps: ['Bak gyros.', 'Warm pita.', 'Beleg met groenten.', 'Tzaziki-achtige yoghurt.', 'Oprollen en serveren.'], tip: 'Komkommer erdoor is lekker.' },
  { id: 'r069', name: 'Rode bieten salade', time: 20, kcal: 350, tags: ['vegetarisch', 'gezond'], kid: false,
    ingredients: [{ productId: 'bieten', amount: 500, unit: 'g' }, { productId: 'feta', amount: 150, unit: 'g' }, { productId: 'walnoten', amount: 80, unit: 'g' }, { productId: 'sla', amount: 100, unit: 'g' }, { productId: 'honing', amount: 1, unit: 'st' }],
    steps: ['Kook of gebruik voorgekookte bieten.', 'Snij in stukken.', 'Meng met sla.', 'Strooi feta en noten.', 'Dressing van honing en azijn.'], tip: 'Koud serveren.' },
  { id: 'r070', name: 'Schnitzel met salade', time: 25, kcal: 580, tags: ['vlees', 'snel'], kid: true,
    ingredients: [{ productId: 'varkensschnitzel', amount: 4, unit: 'st' }, { productId: 'sla', amount: 150, unit: 'g' }, { productId: 'tomaat', amount: 2, unit: 'st' }, { productId: 'citroen', amount: 1, unit: 'st' }, { productId: 'aardappelen', amount: 600, unit: 'g' }],
    steps: ['Bak schnitzels goudbruin.', 'Maak salade.', 'Kook aardappelen.', 'Serveer met citroen.', 'Direct opdienen.'], tip: 'Peterselie aardappelen erbij.' },
  { id: 'r071', name: 'Soep van asperges', time: 30, kcal: 290, tags: ['vegetarisch', 'gezond', 'snel'], kid: true,
    ingredients: [{ productId: 'asperges', amount: 500, unit: 'g' }, { productId: 'ui', amount: 1, unit: 'st' }, { productId: 'groentebouillon', amount: 1000, unit: 'ml' }, { productId: 'room', amount: 100, unit: 'ml' }, { productId: 'brood', amount: 4, unit: 'st' }],
    steps: ['Snij asperges, bewaar punten.', 'Kook stelen zacht.', 'Mix glad.', 'Voeg room toe.', 'Garneer met punten.'], tip: 'Seizoensklassieker in het voorjaar.' },
  { id: 'r072', name: 'Tagliatelle zalm', time: 25, kcal: 560, tags: ['vis', 'pasta'], kid: true,
    ingredients: [{ productId: 'tagliatelle', amount: 400, unit: 'g' }, { productId: 'zalmfilet', amount: 400, unit: 'g' }, { productId: 'room', amount: 150, unit: 'ml' }, { productId: 'dille_vers', amount: 1, unit: 'st' }, { productId: 'citroen', amount: 1, unit: 'st' }],
    steps: ['Kook pasta.', 'Bak zalm in stukken.', 'Maak roomsaus.', 'Meng alles.', 'Garneer met dille.'], tip: 'Snel en elegant.' },
  { id: 'r073', name: 'Taco bowl', time: 25, kcal: 520, tags: ['vlees', 'snel'], kid: true,
    ingredients: [{ productId: 'rundergehakt', amount: 400, unit: 'g' }, { productId: 'rijst', amount: 250, unit: 'g' }, { productId: 'mais', amount: 1, unit: 'st' }, { productId: 'tomaat', amount: 2, unit: 'st' }, { productId: 'cheddar', amount: 100, unit: 'g' }],
    steps: ['Bak gekruid gehakt.', 'Kook rijst.', 'Snij groenten.', 'Schik in kommen.', 'Strooi kaas erover.'], tip: 'Avocado maakt het compleet.' },
  { id: 'r074', name: 'Uiensoup gratine', time: 45, kcal: 420, tags: ['vegetarisch', 'comfort'], kid: true,
    ingredients: [{ productId: 'ui', amount: 6, unit: 'st' }, { productId: 'boter', amount: 40, unit: 'g' }, { productId: 'groentebouillon', amount: 1000, unit: 'ml' }, { productId: 'brood', amount: 4, unit: 'st' }, { productId: 'geraspte_kaas', amount: 100, unit: 'g' }],
    steps: ['Fruit uien 30 min langzaam.', 'Voeg bouillon toe.', 'Sudder 15 min.', 'Leg brood en kaas erop.', 'Gratin onder grill.'], tip: 'Franse klassieker.' },
  { id: 'r075', name: 'Veggie burger', time: 25, kcal: 440, tags: ['vegetarisch', 'snel'], kid: true,
    ingredients: [{ productId: 'veggieburger', amount: 4, unit: 'st' }, { productId: 'hamburgerbroodjes', amount: 4, unit: 'st' }, { productId: 'sla', amount: 4, unit: 'st' }, { productId: 'tomaat', amount: 2, unit: 'st' }, { productId: 'cheddar', amount: 4, unit: 'st' }],
    steps: ['Bak veggieburgers.', 'Toast broodjes.', 'Beleg met groenten en kaas.', 'Serveer met friet of salade.', 'Klaar.'], tip: 'Vegan optie zonder kaas.' },
  { id: 'r076', name: 'Witlof ham kaas', time: 35, kcal: 460, tags: ['comfort', 'vlees'], kid: true,
    ingredients: [{ productId: 'witlof', amount: 4, unit: 'st' }, { productId: 'hesp_dik', amount: 200, unit: 'g' }, { productId: 'geraspte_kaas', amount: 150, unit: 'g' }, { productId: 'bechamel', amount: 300, unit: 'ml' }, { productId: 'aardappelen', amount: 800, unit: 'g' }],
    steps: ['Blancheer witlof.', 'Wikkel in hesp.', 'Schik in schaal met saus.', 'Bestrooi met kaas.', 'Bak 20 min.'], tip: 'Met puree erbij.' },
  { id: 'r077', name: 'Zuurkool stoof', time: 50, kcal: 520, tags: ['vlees', 'comfort'], kid: true,
    ingredients: [{ productId: 'zuurkool', amount: 500, unit: 'g' }, { productId: 'spek_blokjes', amount: 150, unit: 'g' }, { productId: 'aardappelen', amount: 800, unit: 'g' }, { productId: 'ui', amount: 1, unit: 'st' }, { productId: 'appel', amount: 1, unit: 'st' }],
    steps: ['Fruit ui en spek.', 'Voeg zuurkool en appel toe.', 'Sudder 40 min.', 'Kook aardappelen.', 'Serveer samen.'], tip: 'Oost-Europees comfort food.' },
  { id: 'r078', name: 'Kipdijen oven', time: 45, kcal: 590, tags: ['vlees', 'comfort'], kid: true,
    ingredients: [{ productId: 'kipdijen', amount: 800, unit: 'g' }, { productId: 'aardappelen', amount: 800, unit: 'g' }, { productId: 'rozemarijn_vers', amount: 1, unit: 'st' }, { productId: 'knoflook', amount: 4, unit: 'st' }, { productId: 'olijfolie', amount: 2, unit: 'st' }],
    steps: ['Marineer kip.', 'Schik met aardappelen.', 'Besprenkel met olie.', 'Oven 200°C, 40 min.', 'Laat rusten.'], tip: 'Huid wordt lekker krokant.' },
  { id: 'r079', name: 'Lasagne snel', time: 45, kcal: 620, tags: ['vlees', 'pasta', 'comfort'], kid: true,
    ingredients: [{ productId: 'lasagne_vellen', amount: 1, unit: 'st' }, { productId: 'rundergehakt', amount: 500, unit: 'g' }, { productId: 'tomatensaus', amount: 700, unit: 'ml' }, { productId: 'bechamel', amount: 400, unit: 'ml' }, { productId: 'geraspte_kaas', amount: 150, unit: 'g' }],
    steps: ['Bak gehakt met saus.', 'Schik laagjes.', 'Bechamel en kaas bovenop.', 'Oven 35 min.', 'Rust 10 min.'], tip: 'Dubbele portie invriezen.' },
  { id: 'r080', name: 'Mosselen friet', time: 30, kcal: 540, tags: ['vis', 'comfort'], kid: false,
    ingredients: [{ productId: 'mosselen', amount: 2000, unit: 'g' }, { productId: 'diepvriesfriet', amount: 600, unit: 'g' }, { productId: 'ui', amount: 2, unit: 'st' }, { productId: 'selder', amount: 2, unit: 'st' }, { productId: 'witte_wijn', amount: 200, unit: 'ml' }],
    steps: ['Spoel mosselen.', 'Fruit ui en selder.', 'Voeg mosselen en wijn toe.', 'Dek af, kook 8 min.', 'Serveer met friet.'], tip: 'Belgische klassieker.' },
];

// Ensure extra recipe products exist
const extraProductDefs = {
  prei: { name: 'Prei', packAmount: 3, packUnit: 'st', packLabel: '1 bundel (3 st)', price: 1.89, category: 'Groenten & Fruit', unit: 'st' },
  spliterwten: { name: 'Spliterwten', packAmount: 500, packUnit: 'g', packLabel: '1 zak (500g)', price: 1.49, category: 'Droogwaren & Pasta', unit: 'g' },
  tonijn_blik: { name: 'Tonijn in blik', packAmount: 1, packUnit: 'st', packLabel: '1 blik', price: 1.29, category: 'Vlees & Vis', unit: 'st' },
  kappertjes: { name: 'Kappertjes', packAmount: 1, packUnit: 'st', packLabel: '1 potje', price: 1.10, category: 'Sauzen & Kruiden', unit: 'st' },
  tofu: { name: 'Tofu', packAmount: 400, packUnit: 'g', packLabel: '1 blok (400g)', price: 2.19, category: 'Overige', unit: 'g' },
  taugé: { name: 'Taugé', packAmount: 250, packUnit: 'g', packLabel: '1 zak (250g)', price: 0.99, category: 'Groenten & Fruit', unit: 'g' },
  kidneybonen: { name: 'Kidneybonen', packAmount: 1, packUnit: 'st', packLabel: '1 blik', price: 0.89, category: 'Sauzen & Kruiden', unit: 'st' },
  doperwten: { name: 'Doperwten diepvries', packAmount: 500, packUnit: 'g', packLabel: '1 zak (500g)', price: 1.29, category: 'Diepvries', unit: 'g' },
  aubergine: { name: 'Aubergine', packAmount: 1, packUnit: 'st', packLabel: '1 stuk', price: 1.29, category: 'Groenten & Fruit', unit: 'st' },
  mosterd: { name: 'Mosterd', packAmount: 1, packUnit: 'st', packLabel: '1 pot', price: 1.49, category: 'Sauzen & Kruiden', unit: 'st' },
  chili: { name: 'Chili', packAmount: 1, packUnit: 'st', packLabel: '1 stuk', price: 0.30, category: 'Groenten & Fruit', unit: 'st' },
  bladerdeeg: { name: 'Bladerdeeg', packAmount: 1, packUnit: 'st', packLabel: '1 rol', price: 1.49, category: 'Diepvries', unit: 'st' },
  gnocchi: { name: 'Gnocchi', packAmount: 500, packUnit: 'g', packLabel: '1 pak (500g)', price: 2.49, category: 'Droogwaren & Pasta', unit: 'g' },
  cherrytomaten: { name: 'Cherrytomaten', packAmount: 250, packUnit: 'g', packLabel: '1 bak (250g)', price: 1.69, category: 'Groenten & Fruit', unit: 'g' },
  olijfolie: { name: 'Olijfolie', packAmount: 1, packUnit: 'st', packLabel: '1 fles', price: 4.99, category: 'Sauzen & Kruiden', unit: 'st' },
  varkensgyros: { name: 'Gyros varkensvlees', packAmount: 500, packUnit: 'g', packLabel: '1 pak (500g)', price: 4.99, category: 'Vlees & Vis', unit: 'g' },
  bieten: { name: 'Gekookte bieten', packAmount: 500, packUnit: 'g', packLabel: '1 pot (500g)', price: 1.49, category: 'Groenten & Fruit', unit: 'g' },
  walnoten: { name: 'Walnoten', packAmount: 100, packUnit: 'g', packLabel: '1 zak (100g)', price: 2.49, category: 'Overige', unit: 'g' },
  honing: { name: 'Honing', packAmount: 1, packUnit: 'st', packLabel: '1 pot', price: 3.49, category: 'Sauzen & Kruiden', unit: 'st' },
  varkensschnitzel: { name: 'Varkensschnitzel', packAmount: 4, packUnit: 'st', packLabel: '4 stuks', price: 5.99, category: 'Vlees & Vis', unit: 'st' },
  asperges: { name: 'Asperges', packAmount: 500, packUnit: 'g', packLabel: '1 bundel (500g)', price: 3.99, category: 'Groenten & Fruit', unit: 'g' },
  tagliatelle: { name: 'Tagliatelle', packAmount: 500, packUnit: 'g', packLabel: '1 pak (500g)', price: 1.29, category: 'Droogwaren & Pasta', unit: 'g' },
  veggieburger: { name: 'Veggieburger', packAmount: 4, packUnit: 'st', packLabel: '4 stuks', price: 3.99, category: 'Diepvries', unit: 'st' },
  zuurkool: { name: 'Zuurkool', packAmount: 500, packUnit: 'g', packLabel: '1 pot (500g)', price: 1.29, category: 'Groenten & Fruit', unit: 'g' },
  appel: { name: 'Appel', packAmount: 1, packUnit: 'st', packLabel: '1 stuk', price: 0.40, category: 'Groenten & Fruit', unit: 'st' },
  kipdijen: { name: 'Kipdijen', packAmount: 800, packUnit: 'g', packLabel: '1 pak (800g)', price: 5.49, category: 'Vlees & Vis', unit: 'g' },
  lasagne_vellen: { name: 'Lasagnevellen', packAmount: 1, packUnit: 'st', packLabel: '1 pak', price: 1.79, category: 'Droogwaren & Pasta', unit: 'st' },
  mosselen: { name: 'Mosselen', packAmount: 2000, packUnit: 'g', packLabel: '2 kg', price: 8.99, category: 'Vlees & Vis', unit: 'g' },
  erwten: { name: 'Erwten diepvries', packAmount: 500, packUnit: 'g', packLabel: '1 zak (500g)', price: 1.19, category: 'Diepvries', unit: 'g' },
};

for (const [id, def] of Object.entries(extraProductDefs)) {
  if (!products[id]) products[id] = def;
}

// Fix aliases from slug mismatches
const aliases = {
  gehakt_half_om_half: 'gehakt_half_om_half',
  rundergehakt: 'rundergehakt',
  spek_blokjes: 'spek_blokjes',
  diepvries_groenten: 'diepvries_groenten',
  ketjap_manis: 'ketjap_manis',
  dille_vers: 'dille_vers',
  rozemarijn_vers: 'rozemarijn_vers',
  hesp_dik: 'hesp_dik',
  spinazie_vers: 'spinazie_vers',
  garnalen_diepvries: 'garnalen_diepvries',
};
for (const r of extra) {
  for (const ing of r.ingredients) {
    if (!products[ing.productId]) {
      // try to find close match
      const key = Object.keys(products).find((k) => k.includes(ing.productId.replace(/_/g, '')) || ing.productId.includes(k));
      if (key) ing.productId = key;
      else if (extraProductDefs[ing.productId]) ing.productId = ing.productId;
      else console.warn('Missing product:', ing.productId, 'in', r.name);
    }
  }
}

recipes.push(...extra);

// Store-realistic pack sizes / prices (override prototype defaults).
const productCorrections = {
  kipfilet: { packAmount: 1000, packUnit: 'g', packLabel: '1 pak (1000g)', price: 9.69 },
};
for (const [id, patch] of Object.entries(productCorrections)) {
  if (products[id]) Object.assign(products[id], patch);
}

const stores = [
  { id: 'colruyt', name: 'Colruyt', color: '#E31E24', markup: 1.05, collectGo: true },
  { id: 'lidl', name: 'Lidl', color: '#0050AA', markup: 0.92, collectGo: false },
  { id: 'delhaize', name: 'Delhaize', color: '#C8102E', markup: 1.10, collectGo: true },
  { id: 'aldi', name: 'Aldi', color: '#00529B', markup: 0.89, collectGo: false },
  { id: 'carrefour', name: 'Carrefour', color: '#004E9A', markup: 1.03, collectGo: true },
];

const dataDir = join(root, 'public', 'data');
mkdirSync(dataDir, { recursive: true });
writeFileSync(join(dataDir, 'products.json'), JSON.stringify(products, null, 2));
writeFileSync(join(dataDir, 'recipes.json'), JSON.stringify(recipes, null, 2));
writeFileSync(join(dataDir, 'stores.json'), JSON.stringify(stores, null, 2));

console.log(`Generated ${Object.keys(products).length} products, ${recipes.length} recipes`);
