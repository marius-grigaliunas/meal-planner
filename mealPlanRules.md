# SmakelijkPlan — Meal Planning Rules

**Single source of truth** for how weekly menus are built, ordered, and placed.  
All future algorithm changes must satisfy these rules or explicitly document why a rule was relaxed.

---

## 1. Why this exists

SmakelijkPlan is not a recipe generator. It is a **decision-removal tool** for households that argue about:

- *What do we eat this week?*
- *Where do we shop?*
- *What do we need to buy?*

The planner must feel **fair, varied, and realistic** — not clever for its own sake.  
If the output creates doubt (“same thing again?”, “too heavy every night”, “this doesn’t fit breakfast”), people stop using it.

---

## 2. User goals (design north star)

| Goal | What success looks like |
|------|-------------------------|
| End weekly food arguments | One agreed plan, shareable with partner |
| Variety without thinking | Different meals across the week; repeats feel rare |
| Budget confidence | Total feels plausible; user can tick “already at home” |
| Practical shopping | Buyable pack sizes, one list, grouped by aisle |
| Family-fit | Portions match adults + children; kid-friendly when needed |
| Low effort on busy days | Faster/lighter meals when energy is low (Mon–Thu) |

**Out of scope:** live supermarket prices, perfect nutritional optimization, diet coaching.

---

## 3. Planning model

### 3.1 Horizon

- Plan **one calendar week**: Monday → Sunday.
- Each generation produces a full week (or regenerates it via shuffle).
- History spans **multiple weeks** so the same dish does not return too soon.

### 3.2 Meal slots

Three possible slots per day, in this order:

1. **Ontbijt** (breakfast)
2. **Lunch**
3. **Avondmaal** (dinner) — default; most users only enable this

The user selects which slots to plan. Unselected slots are ignored.

### 3.3 Unit of assignment

- Assign **one recipe per slot per day** (e.g. `Maandag · Lunch → Recipe X`).
- Never assign the same recipe to multiple slots on the **same day** (R1).
- Never assign the **same recipe on consecutive days** within the same meal slot (R6).
- A recipe may appear **at most twice per week** per meal slot, on **non-consecutive** days (three times only when planning 21 slots and budget mode requires it — still subject to R6).

---

## 4. Hard rules (never break)

These are non-negotiable. Violating them produces a plan that feels wrong immediately.

### R1 — No same dish twice in one day

> **The same recipe ID must not appear in more than one meal slot on the same calendar day.**

Why: sensory-specific satiety and boredom — eating identical food at breakfast, lunch, and dinner feels punishing, not efficient. Ingredient reuse across meals is fine; **the dish name must differ**.

### R6 — No consecutive same dish (per meal slot)

> **Within each meal type (ontbijt, lunch, avondmaal), the recipe on day N must not be the same as on day N−1.**

Each slot gets its **own 7-day sequence**. Monday breakfast ≠ Tuesday breakfast; Monday lunch ≠ Tuesday lunch; and so on.

**Invalid example** (budget optimizer copying the cheapest pick):

```
ontbijt:   r106, r106, r106, r095, …   ← same croque Mon–Wed
lunch:     r024, r024, r024, r043, …   ← same rijst-kip Mon–Wed
avondmaal: r035, r035, r035, r077, …   ← same pasta Mon–Wed
```

That reads as “we only eat three meals all week” even though dinner/lunch/breakfast differ **within** a day. Users experience repetition **day to day**, not slot to slot.

Why: habituation — seeing the same dish name on tomorrow’s plan triggers “not this again” before the week starts. Variety must be **visible on the calendar**, not only in the shopping list.

**Rules:**

- **Hard:** no `recipeIds[mealType][d] === recipeIds[mealType][d−1]` for any day index 1…6.
- **Soft:** when a recipe repeats later in the week (same slot), prefer **at least one day gap** (e.g. Mon + Thu, not Mon + Tue).
- **Budget mode:** cheaper swaps must rotate across days — never paste one cheap breakfast/lunch/dinner triplet across Mon–Wed to force the total down.

If the eligible pool has fewer than 7 recipes for a slot, allow **at most 2 consecutive identical days**, then must change — and surface a “limited breakfast/lunch pool” note to the user.

### R2 — Respect dietary & preference filters

If the user selected preferences, the pool must honour them:

- **Vegetarisch** → no meat/fish mains unless user also selected vlees/vis/gevarieerd
- **Halal** → no pork (spek, worst, etc.)
- **Kindvriendelijk** or children in household → prefer `kid: true` recipes when pool allows
- **Gezond** → prefer meals under ~600 kcal when pool allows

If filters leave fewer than 7 eligible recipes, relax in this order: style filters → health filter → widen protein pool → full database (never violate halal if selected).

### R3 — Meal-slot appropriateness

A recipe may only be placed in slots it is appropriate for:

| Slot | Allowed | Not allowed |
|------|---------|-------------|
| **Ontbijt** | Light, quick (≤25 min), lower kcal; eggs, bread, yoghurt, simple hot dishes | Stews, oven bakes, pasta mains, heavy meat dinners |
| **Lunch** | Salads, soups, wraps, lighter pasta, leftovers-style meals | Long oven dishes, celebratory heavy dinners |
| **Avondmaal** | Full mains including heavy / comfort food | — |

**Rule of thumb:** if you would not reasonably eat it at that time of day in a Belgian household, do not place it there.

### R4 — Budget cap (when optimizing for price)

When budget fitting is active, the **shopping list total** (after pack rounding, minus “in fridge” items) must not exceed the user’s weekly budget.  
If impossible, produce the cheapest valid week and flag that budget is tight — do not silently exceed.

### R5 — Portion scaling

Scale ingredient amounts from a **2-person base** using household equivalents:

```
equivalentAdults = adults + baby×0.2 + peuter×0.4 + kleuter×0.6 + kind×0.8
scale = max(equivalentAdults, 0.5) / 2
```

Shopping list uses **rounded-up pack sizes** (you buy a 250g butter block, not 50g).

---

## 5. Soft rules (optimize for)

These guide *placement within the week*, not just filtering.

### S1 — Week-level variety (deck + history)

- Prefer recipes not used in the **last ~8 weeks** (meal history).
- Use a **deck**: shuffle eligible recipes, draw without replacement until deck empties, then reshuffle excluding recent history.
- Avoid the same recipe more than **2× per week** in the same meal slot, on **non-consecutive** days (exception: 21-slot budget mode → max 3×, still subject to R6).
- Draw **per meal type** (separate 7-day sequences), not one recipe copied to all days.

Why: people notice repetition before they notice minor price differences.

### S2 — Day-level energy curve

Spread effort and heaviness across the week:

| Day | Placement bias |
|-----|----------------|
| **Maandag** | Simpler, faster dinners (≤30 min); recover from weekend |
| **Di–Do** | Mix of quick and normal; at most one “heavy” dinner in a row |
| **Vrijdag** | Slightly more indulgent / comfort allowed |
| **Za–Zo** | Longer cooks acceptable (oven, stoof, batch) |

**Heavy dinner** = high kcal (≥550), long time (≥45 min), or explicit heavy tags (stoof, gratin, lasagne, etc.).

**Rule:** no more than **two heavy dinners in a row**. Prefer a light lunch on days with a heavy dinner.

### S3 — Protein & style mix across the week

When user selects multiple preferences (e.g. vlees + vis + vegetarisch):

- Distribute protein types across the week — do not cluster all fish on Tue–Wed.
- Minimum quota: each selected protein/style preference should appear **at least once** if the week has enough slots.

### S4 — Ingredient harmony (shopping psychology)

- Reusing ingredients across the week is **good** (one pack of mince, one bag of potatoes).
- Reusing the **same finished dish** on the same day is **bad** (R1).
- Prefer plans where overlapping ingredients reduce waste, as long as variety rules hold.

### S5 — Lunch lighter than dinner

When both lunch and dinner are planned:

- Lunch kcal should generally be **≤ dinner kcal** on the same day.
- If dinner is heavy, lunch should be soup, salad, wrap, or fruit-forward — not a second full hot meal.

### S6 — Fruit at lunch (Belgian habit)

Where possible, include fruit-forward or fresh options at lunch several times per week.  
This matches common Belgian lunch patterns and supports “gezond” without preaching.

---

## 6. Placement algorithm (recommended order)

When building a week, apply decisions in this sequence:

```
1. Read user settings (family, budget, prefs, meal slots, fuel)
2. Build eligible pools per meal type (filter + slot appropriateness)
3. Draw / assign recipes **per meal type** with deck + history (7 distinct days per slot when pool allows)
4. Enforce R1: fix same-day duplicates (swap slot assignments)
5. Enforce R6: fix consecutive-day duplicates within each meal slot
6. Apply day-level variety (S2, S5): balance heavy/light across days
7. Apply preference quotas (S3) across the week
8. Fit to budget if required (R4): swap expensive slots for cheaper alternatives **without breaking R6**
9. Re-check R1, R3, and R6 after any swap
10. Build shopping list (pack rounding, categories)
11. Rank stores (markup + fuel — indicative only)
12. Persist plan + update deck/history
```

**Never** swap a meal to save money if it breaks R1, R2, R3, or **R6**.

---

## 7. Shuffle / regenerate behaviour

When the user taps **“Ander menu”**:

- Keep the **same settings** (family, budget, prefs).
- Produce a **different valid week** — not a cosmetic reshuffle.
- Return current week’s recipes to the deck (or draw next 7 from deck).
- Clear “in fridge” checkboxes for the new plan.
- Do not reset multi-week history unless explicitly starting fresh.

---

## 8. Sharing & household psychology

- The plan should be **legible at a glance**: day → meal type → dish name → rough cost.
- Shopping list is the **primary share artefact** (WhatsApp to partner).
- Wording is Dutch, neutral, non-judgmental — no “guilty” or “cheat day” language.
- Disclaimers on price estimates reduce trust damage when real receipts differ.

---

## 9. Preference: “Gevarieerd”

**Gevarieerd alone** = no hard protein/style filter; maximize variety via deck + quotas.

**Gevarieerd + other prefs** = filter pool by other prefs, then maximize variety within that pool.

Never interpret gevarieerd as “random” — it means **structured variety**, not chaos.

---

## 10. What we explicitly do not do

- Optimize for micronutrients or calories as a diet plan
- Guarantee cheapest real-world shop (prices are estimates)
- Force AI-generated recipes at runtime
- Plan same dish for all slots to minimize shopping (violates R1 and user trust)
- Copy the cheapest meal across consecutive days to meet budget (violates R6 — reads as “same food all week”)
- Hide repeats — if a recipe appears twice in a week, it should be on **non-consecutive days** when possible

---

## 11. Acceptance checklist (manual QA)

Before shipping algorithm changes, verify:

- [ ] No day has the same recipe in two slots (R1)
- [ ] No meal slot has the same recipe on two consecutive days (R6)
- [ ] Each enabled meal type has 7 different recipes when the pool has ≥7 eligible recipes
- [ ] Every assigned recipe matches its slot type (breakfast food at breakfast)
- [ ] Halal / vegetarian selections are honoured
- [ ] Three consecutive weeks produce no recipe repeat (with deck ≥60 recipes)
- [ ] Heavy dinners are not packed Mon–Tue–Wed back-to-back
- [ ] Shopping list uses pack sizes, not fractional grams
- [ ] Budget mode does not exceed cap without user-visible signal
- [ ] Shuffle produces a meaningfully different week

---

## 12. Glossary

| Term | Meaning |
|------|---------|
| **Recipe** | A named dish with ingredients, steps, tags |
| **Slot** | One meal occasion: `{day, mealType}` |
| **Deck** | Ordered queue of recipe IDs for fair rotation |
| **History** | Recipe IDs from recent weeks — excluded on reshuffle |
| **Heavy** | High effort or high kcal dinner |
| **Pack rounding** | Shopping qty rounded to what you actually buy in store |

---

*Version 1.1 — SmakelijkPlan. Update this file when algorithm rules change; do not scatter rules only in code comments.*
