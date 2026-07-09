const modal = () => document.getElementById('modal-recipe');
const nameEl = () => document.getElementById('r-name');
const subEl = () => document.getElementById('r-sub');
const bodyEl = () => document.getElementById('r-body');

function f2(n) {
  return (+n || 0).toFixed(2);
}

export function openRecipeModal(meal, totalPersons) {
  nameEl().textContent = meal.name;
  subEl().textContent =
    `${meal.day} · ${meal.type} · ⏱ ${meal.time} · 🔥 ${meal.kcal} kcal · 💶 €${f2(meal.totalPrice)} (${totalPersons} pers.)`;

  let html = '<div class="modal-sec">Ingrediënten</div>';
  meal.ingredients.forEach((ing, i) => {
    const last = i === meal.ingredients.length - 1;
    html += `<div class="ing-row" style="${last ? 'border-bottom:none' : ''}">` +
      `<span class="ing-name">${ing.name}</span>` +
      `<span class="ing-qty">${ing.qty}</span>` +
      `<span class="ing-price">€${f2(ing.price)}</span></div>`;
  });

  html += '<div class="modal-sec">Bereidingswijze</div>';
  meal.steps.forEach((s, i) => {
    html += `<div class="recipe-step"><div class="step-num">${i + 1}</div>${s}</div>`;
  });

  if (meal.tip) {
    html += `<div class="recipe-tip">💡 ${meal.tip}</div>`;
  }

  html += '<div class="modal-sec">Recept online zoeken</div><div class="src-links">';
  const q = encodeURIComponent(meal.name + ' recept');
  html += `<a class="src-link" style="border-color:#F4742B;color:#F4742B" href="https://njam.tv/recepten?query=${q}" target="_blank" rel="noopener">🟠 njam!</a>`;
  html += `<a class="src-link" style="border-color:#2C7A36;color:#2C7A36" href="https://15gram.be/recepten?q=${q}" target="_blank" rel="noopener">🟢 15gram</a>`;
  html += `<a class="src-link" style="border-color:#E31E24;color:#E31E24" href="https://colruyt.be/nl/recepten?search=${q}" target="_blank" rel="noopener">🔴 Colruyt</a>`;
  html += '</div>';

  bodyEl().innerHTML = html;
  modal().classList.add('show');
}

export function closeRecipeModal() {
  modal().classList.remove('show');
}

export function openShareModal() {
  document.getElementById('modal-share').classList.add('show');
}

export function closeShareModal() {
  document.getElementById('modal-share').classList.remove('show');
}

export function openPlanActionsModal() {
  document.getElementById('modal-plan-actions')?.classList.add('show');
}

export function closePlanActionsModal() {
  document.getElementById('modal-plan-actions')?.classList.remove('show');
}

export function closeModal(id) {
  document.getElementById(id)?.classList.remove('show');
}
