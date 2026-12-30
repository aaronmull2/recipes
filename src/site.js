// Makes every page of the site from views/ and data/.
const fs = require('fs');
const path = require('path');
const { recipeList, recipeParts } = require('./recipe-pages.js');

const ROOT = path.join(__dirname, '..');
const RECIPES = path.join(ROOT, 'data', 'recipes');
const PHOTOS = path.join(ROOT, 'data', 'photos');
const PUBLIC = path.join(ROOT, 'public');

const view = name => fs.readFileSync(path.join(ROOT, 'views', name), 'utf8');
const fill = (html, parts) => Object.entries(parts).reduce((page, [marker, content]) => page.replace(marker, () => content), html);

// Stops with a clear message if a recipe is broken, so a mistake never reaches the live site.
function loadRecipes() {
  const photos = fs.readdirSync(PHOTOS);
  return fs.readdirSync(RECIPES).filter(file => file.endsWith('.json')).map(file => {
    const problem = message => new Error(`data/recipes/${file}: ${message}`);
    const id = file.slice(0, -5);
    if (!/^[a-z0-9-]+$/.test(id)) throw problem('file names can only use lowercase letters, numbers and dashes');
    let recipe;
    try { recipe = JSON.parse(fs.readFileSync(path.join(RECIPES, file), 'utf8')); } catch (error) { throw problem(error.message); }
    for (const field of ['name', 'cook', 'ingredients', 'method']) if (!recipe[field]) throw problem(`"${field}" is missing`);
    // Capital letters matter on the live site, even though they don't on Windows.
    if (recipe.photo && !photos.includes(recipe.photo)) throw problem(`data/photos has no file called exactly "${recipe.photo}"`);
    return { ...recipe, id };
  });
}

// Returns { 'index.html': '<!DOCTYPE...', 'recipes/honey-garlic-chicken.html': ... }
function makePages() {
  const recipes = loadRecipes();
  const pages = { 'index.html': fill(view('home.html'), { '<!--recipes-->': recipeList(recipes) }), '404.html': view('404.html') };
  for (const recipe of recipes) pages[`recipes/${recipe.id}.html`] = fill(view('recipe.html'), recipeParts(recipe));
  return pages;
}

module.exports = { makePages, ROOT, PHOTOS, PUBLIC };
