import { getScale } from './products.js';

export function slotKey(type, dayIndex) {
  return `${type}:${dayIndex}`;
}

export function parseSlotKey(key) {
  const [type, di] = key.split(':');
  return { type, dayIndex: +di };
}

export function getHouseholdPortions(settings) {
  return (
    settings.adults +
    settings.baby * 0.2 +
    settings.peuter * 0.4 +
    settings.kleuter * 0.6 +
    settings.kind * 0.8
  );
}

export function portionsToScale(portions) {
  return Math.max(portions, 0.5) / 2;
}

export function getSlotScale(settings, portionOverrides, slotKeyStr) {
  if (portionOverrides?.[slotKeyStr] != null) {
    return portionsToScale(portionOverrides[slotKeyStr]);
  }
  return getScale(settings);
}

export function getSlotPortions(settings, portionOverrides, slotKeyStr) {
  if (portionOverrides?.[slotKeyStr] != null) {
    return portionOverrides[slotKeyStr];
  }
  return getHouseholdPortions(settings);
}

export function isSlotLocked(lockedSlots, key) {
  return (lockedSlots || []).includes(key);
}

export function isSlotDeleted(deletedSlots, key) {
  return (deletedSlots || []).includes(key);
}

export function isSlotEmpty(recipeIds, type, dayIndex) {
  const ids = recipeIds?.[type];
  if (!ids) return true;
  return ids[dayIndex] == null;
}

export function normalizePlanMeta(currentPlan) {
  return {
    lockedSlots: [...(currentPlan?.lockedSlots || [])],
    portionOverrides: { ...(currentPlan?.portionOverrides || {}) },
    deletedSlots: [...(currentPlan?.deletedSlots || [])],
  };
}

export function ensureRecipeIdArrays(recipeIds, mealTypes) {
  const normalized = Array.isArray(recipeIds) ? { avondmaal: [...recipeIds] } : { ...recipeIds };
  for (const type of mealTypes) {
    if (!normalized[type]) normalized[type] = Array(7).fill(null);
    while (normalized[type].length < 7) normalized[type].push(null);
    normalized[type] = normalized[type].slice(0, 7);
  }
  return normalized;
}

export function getRecipeAt(recipeIds, slotKeyStr) {
  const { type, dayIndex } = parseSlotKey(slotKeyStr);
  const ids = recipeIds?.[type];
  if (!ids) return null;
  return ids[dayIndex] ?? null;
}

export function cloneRecipeIds(recipeIds, mealTypes) {
  return ensureRecipeIdArrays(recipeIds, mealTypes);
}

export function countUnlockedSlots(recipeIds, lockedSlots, deletedSlots, mealTypes) {
  let count = 0;
  for (const type of mealTypes) {
    for (let di = 0; di < 7; di++) {
      const key = slotKey(type, di);
      if (isSlotDeleted(deletedSlots, key)) continue;
      if (isSlotLocked(lockedSlots, key)) continue;
      count++;
    }
  }
  return count;
}
