// Shared by every page. You shouldn't need to edit this to add a recipe.

// Every page: light/dark slider. Light unless you switch it.
const root = document.documentElement;
try {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme) root.dataset.theme = savedTheme;
} catch { /* stay on light */ }

const themeSwitch = document.createElement('input');
themeSwitch.type = 'checkbox';
themeSwitch.setAttribute('role', 'switch');
themeSwitch.autocomplete = 'off';
themeSwitch.checked = root.dataset.theme === 'dark';
themeSwitch.addEventListener('change', () => {
  root.dataset.theme = themeSwitch.checked ? 'dark' : 'light';
  try { localStorage.setItem('theme', root.dataset.theme); } catch { /* lasts until the page closes */ }
});
const themeLabel = document.createElement('label');
themeLabel.id = 'theme';
themeLabel.append(themeSwitch, 'Dark mode');
let navbar = document.querySelector('.navbar');
if (!navbar) { // pages without their own bar get one just for the slider
  navbar = document.createElement('nav');
  navbar.className = 'navbar';
  document.body.prepend(navbar);
}
navbar.prepend(themeLabel);

// Home page: search box and filters. A recipe has to match all of them to show.
const search = document.getElementById('search');
if (search) {
  const recipes = [...document.querySelectorAll('#recipes li')];
  const [protein, grams, calories, carb] = ['protein', 'grams', 'calories', 'carb'].map(name => document.getElementById('filter-' + name));
  const types = (recipe, name) => recipe.dataset[name].split('|').filter(Boolean);

  const filterButton = document.getElementById('filter-button');
  const filterCount = document.getElementById('filter-count');
  filterButton.addEventListener('click', () => {
    const panel = document.getElementById('filters');
    panel.hidden = !panel.hidden;
    filterButton.setAttribute('aria-expanded', !panel.hidden);
  });

  // Offer only the types your recipes actually use.
  for (const [menu, name] of [[protein, 'protein'], [carb, 'carb']]) {
    const used = new Set(recipes.flatMap(recipe => types(recipe, name)));
    menu.append(...[...used].sort().map(type => new Option(type, type)));
  }

  const filter = () => {
    const words = search.value.trim().toLowerCase();
    let shown = 0;
    recipes.forEach(item => {
      item.hidden = !(item.textContent.toLowerCase().includes(words)
        && (!protein.value || types(item, 'protein').includes(protein.value))
        && (!carb.value || types(item, 'carb').includes(carb.value))
        && Number(item.dataset.grams) >= Number(grams.value)
        && (!calories.value || (item.dataset.calories && Number(item.dataset.calories) <= Number(calories.value))));
      if (!item.hidden) shown++;
    });
    document.getElementById('no-results').hidden = shown > 0;

    // Show how many filters are on, so they aren't forgotten when the menu is closed.
    const active = [protein.value, Number(grams.value), calories.value, carb.value].filter(Boolean).length;
    filterCount.textContent = active;
    filterCount.hidden = !active;
    filterButton.setAttribute('aria-label', active ? `Filters, ${active} on` : 'Filters');
  };
  [search, protein, grams, calories, carb].forEach(control => control.addEventListener('input', filter));
  window.addEventListener('pageshow', filter); // the browser may refill your choices when you press Back
  filter();
}

// Recipe pages: add a tick box to every checklist item and remember the ticks.
const items = document.querySelectorAll('.checklist li');
if (items.length) {
  // Ticks are saved in this browser, separately for each recipe.
  const key = 'ticks:' + location.pathname + location.search;
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(key)) || []; } catch { /* start with no ticks */ }

  const seen = {};
  const boxes = [...items].map(item => {
    // Identify items by their text, so adding a line doesn't move existing ticks.
    const text = item.parentElement.tagName + ':' + item.textContent.trim().replace(/\s+/g, ' ');
    seen[text] = (seen[text] || 0) + 1;

    const box = document.createElement('input');
    box.type = 'checkbox';
    box.autocomplete = 'off';
    box.value = text + '#' + seen[text];
    box.checked = saved.includes(box.value);

    const words = document.createElement('span');
    words.append(...item.childNodes);
    const label = document.createElement('label');
    label.append(box, words);
    item.append(label);
    return box;
  });

  const save = () => {
    const ticked = boxes.filter(box => box.checked).map(box => box.value);
    try { localStorage.setItem(key, JSON.stringify(ticked)); } catch { /* ticks last until the page closes */ }
  };
  boxes.forEach(box => box.addEventListener('change', save));

  document.getElementById('reset')?.addEventListener('click', () => {
    boxes.forEach(box => { box.checked = false; });
    save();
  });
}
