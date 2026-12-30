// Turns recipes into the HTML that fills the gaps in views/home.html and views/recipe.html.
const escape = value => String(value).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// "300 g | Beef mince" becomes a bold amount followed by the ingredient.
function ingredient(text) {
  const [amount, name] = text.split('|').map(part => part.trim());
  return name ? `<b>${escape(amount)}</b> ${escape(name)}` : escape(amount);
}

// 110 becomes "1 hr 50 min"
const duration = minutes => [minutes >= 60 && `${Math.floor(minutes / 60)} hr`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');

// Short nutrition line for the home page, e.g. 676 kcal  F 19g  C 81g  P 51g
function macros(nutrition = {}) {
  const parts = [['Calories', ''], ['Fat', 'F '], ['Carbs', 'C '], ['Protein', 'P ']]
    .filter(([label]) => nutrition[label])
    .map(([label, short]) => `<span title="${label} per serving">${short}${escape(nutrition[label])}</span>`);
  return parts.length ? `<div class="macros">${parts.join(' ')}</div>` : '';
}

function recipeList(recipes) {
  return [...recipes].sort((a, b) => a.name.localeCompare(b.name)).map(recipe => {
    const filters = `data-protein="${escape((recipe.proteinType || []).join('|'))}" data-carb="${escape((recipe.carbType || []).join('|'))}" data-grams="${parseFloat(recipe.nutrition?.Protein) || 0}" data-calories="${parseFloat(recipe.nutrition?.Calories) || ''}"`;
    return `<li ${filters}><a href="/recipes/${recipe.id}"><div><strong>${escape(recipe.name)}</strong> ${macros(recipe.nutrition)}</div> <span>${duration((recipe.prep || 0) + recipe.cook)}</span></a></li>`;
  }).join('\n');
}

// What goes in place of each marker in recipe.html.
function recipeParts(recipe) {
  const groups = Object.entries(recipe.ingredients).map(([title, items]) => `
      <h3>${escape(title)}</h3>
      <ul class="checklist">${items.map(item => `<li>${ingredient(item)}</li>`).join('')}</ul>`);
  const steps = recipe.method.map(({ part, step, uses = [] }) => `<li>${part ? `<em class="part">${escape(part)}</em> ` : ''}${escape(step)}${uses.length
    ? ` <span class="uses">${uses.map(item => `<span>${ingredient(item)}</span>`).join(' ')}</span>` : ''}</li>`);
  const nutrition = Object.entries(recipe.nutrition || {}).map(([label, amount]) =>
    `<div><dt>${escape(label)}</dt><dd>${escape(amount)}</dd></div>`);

  return {
    '<!--title-->': `<title>${escape(recipe.name)} - Arnside Recipes</title>`,
    '<!--name-->': escape(recipe.name),
    '<!--facts-->': `<span>Serves ${escape(recipe.serves)}</span>${recipe.prep ? ` <span>Prep ${duration(recipe.prep)}</span>` : ''} <span>Cook ${duration(recipe.cook)}</span>`,
    '<!--intro-->': recipe.intro ? `<p class="intro">${escape(recipe.intro)}</p>` : '',
    '<!--notes-->': recipe.notes ? `<p class="notes"><b>Tip:</b> ${escape(recipe.notes)}</p>` : '',
    '<!--source-->': recipe.source ? `<p class="source">Recipe from ${escape(recipe.source)}</p>` : '',
    '<!--photo-->': recipe.photo ? `<img class="photo" src="/photos/${escape(encodeURIComponent(recipe.photo))}" alt="${escape(recipe.name)}">` : '',
    '<!--ingredients-->': groups.join(''),
    '<!--method-->': steps.join('\n'),
    '<!--nutrition-->': nutrition.length
      ? `<section><h2>Nutrition per serving</h2><dl class="nutrition">${nutrition.join('')}</dl></section>` : '',
  };
}

module.exports = { recipeList, recipeParts };
