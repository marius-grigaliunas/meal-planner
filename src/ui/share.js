function formatPortions(meal) {
  if (!meal.portionOverride) return '';
  const n = Math.round(meal.portions * 10) / 10;
  const label = Number.isInteger(n) ? n : n.toFixed(1);
  return ` (${label} porties)`;
}

function formatMenuText(plan) {
  let txt = '🍽️ WEEKMENU\n\n';
  const byDay = {};
  for (const meal of plan.meals || []) {
    if (!byDay[meal.day]) byDay[meal.day] = [];
    byDay[meal.day].push(meal);
  }
  for (const [day, meals] of Object.entries(byDay)) {
    txt += `${day}:\n`;
    for (const m of meals) {
      txt += `  ${m.type}: ${m.removed ? 'Geen maaltijd' : m.name}${m.removed ? '' : formatPortions(m)}\n`;
    }
    txt += '\n';
  }
  return txt;
}

export function formatShoppingListText(plan, settings) {
  let txt = '🛒 BOODSCHAPPENLIJST — SmakelijkPlan\n\n';
  const checked = new Set(plan.pantryChecked || []);

  for (const [cat, items] of Object.entries(plan.shoppingList || {})) {
    const visible = items.filter((i) => !checked.has(i.productId));
    if (!visible.length) continue;
    txt += `${cat}:\n`;
    for (const item of visible) {
      txt += `  - ${item.name} (${item.qty}) — €${item.price.toFixed(2)}\n`;
    }
    txt += '\n';
  }

  txt += `Geschat totaal: €${plan.shopTotal.toFixed(2)}\n`;
  txt += `Budget: €${settings.budget}/week · ${plan.totalPersons} personen\n`;
  return txt;
}

export async function sharePlan(plan, settings) {
  const text =
    `🍽️ Ons weekmenu — SmakelijkPlan\n` +
    `Budget: €${settings.budget} · Gezin: ${plan.totalPersons} personen\n` +
    `Boodschappen (geschat): €${plan.shopTotal.toFixed(2)}\n\n` +
    formatMenuText(plan) +
    formatShoppingListText(plan, settings);

  if (navigator.share) {
    try {
      await navigator.share({ title: 'SmakelijkPlan', text });
      return;
    } catch {
      /* user cancelled */
    }
  }
  await copyText(text);
  alert('✅ Weekmenu gekopieerd!');
}

export async function copyShoppingList(plan, settings) {
  const text = formatShoppingListText(plan, settings);
  await copyText(text);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}
