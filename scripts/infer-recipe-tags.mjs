/**
 * Infers protein tags (vlees, vis, vegetarisch) and varken from recipe ingredients.
 * Run: node scripts/infer-recipe-tags.mjs
 */
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const recipesPath = join(__dirname, '..', 'public', 'data', 'recipes.json');

const VLEES_PRODUCTS = new Set([
  'kipfilet',
  'kipdijen',
  'rundergehakt',
  'gehakt_half_om_half',
  'rookworst',
  'spek_blokjes',
  'chorizo',
  'varkensgyros',
  'varkensschnitzel',
  'hamburgers',
  'runderstoofvlees',
  'biefstuk',
  'hesp',
  'hesp_dik',
]);

const VARKEN_PRODUCTS = new Set([
  'spek_blokjes',
  'rookworst',
  'chorizo',
  'hesp',
  'hesp_dik',
  'varkensgyros',
  'varkensschnitzel',
  'hamburgers',
]);

const VIS_PRODUCTS = new Set([
  'zalmfilet',
  'kabeljauwfilet',
  'garnalen_diepvries',
  'gemengde_vis',
  'tonijn_blik',
  'mosselen',
]);

const PROTEIN_TAGS = ['vlees', 'vis', 'vegetarisch'];

function ingredientIds(recipe) {
  return (recipe.ingredients || []).map((i) => i.productId);
}

function inferProteinTag(recipe) {
  const ids = ingredientIds(recipe);
  const hasVlees = ids.some((id) => VLEES_PRODUCTS.has(id));
  const hasVis = ids.some((id) => VIS_PRODUCTS.has(id));

  if (hasVlees) return 'vlees';
  if (hasVis) return 'vis';
  return null;
}

function inferVarken(recipe) {
  return ingredientIds(recipe).some((id) => VARKEN_PRODUCTS.has(id));
}

function addTag(tags, tag) {
  if (!tags.includes(tag)) tags.push(tag);
}

function removeProteinTags(tags) {
  return tags.filter((t) => !PROTEIN_TAGS.includes(t));
}

const recipes = JSON.parse(readFileSync(recipesPath, 'utf8'));
let updated = 0;

for (const recipe of recipes) {
  const tags = [...(recipe.tags || [])];
  const hadProtein = PROTEIN_TAGS.some((t) => tags.includes(t));
  const inferred = inferProteinTag(recipe);

  if (!hadProtein && inferred) {
    const cleaned = removeProteinTags(tags);
    addTag(cleaned, inferred);
    recipe.tags = cleaned;
    updated++;
    console.log(`  ${recipe.id} ${recipe.name}: +${inferred}`);
  }

  if (inferVarken(recipe) && !recipe.tags.includes('varken')) {
    addTag(recipe.tags, 'varken');
    updated++;
    console.log(`  ${recipe.id} ${recipe.name}: +varken`);
  }
}

writeFileSync(recipesPath, JSON.stringify(recipes, null, 2) + '\n');
console.log(`Updated ${recipes.length} recipes (${updated} tag changes).`);
