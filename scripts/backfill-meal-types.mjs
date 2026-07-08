/**
 * Backfill mealTypes on recipes that lack explicit slot tags.
 * Run: node scripts/backfill-meal-types.mjs
 */
import { readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { recipeMealTypes } from '../src/core/deck.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const recipesPath = join(__dirname, '..', 'public', 'data', 'recipes.json');

const recipes = JSON.parse(readFileSync(recipesPath, 'utf8'));
let updated = 0;

for (const recipe of recipes) {
  if (recipe.mealTypes?.length) continue;
  const types = recipeMealTypes(recipe);
  if (types.length) {
    recipe.mealTypes = types;
    updated++;
  }
}

writeFileSync(recipesPath, `${JSON.stringify(recipes, null, 2)}\n`);
console.log(`Backfilled mealTypes on ${updated} recipes (${recipes.length} total).`);
