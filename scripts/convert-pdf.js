// Turns a recipe PDF into a recipe file.
//   Preview:  node scripts/convert-pdf.js "pdfs/HONEY GARLIC CHICKEN.pdf"
//   Save:     node scripts/convert-pdf.js "pdfs/HONEY GARLIC CHICKEN.pdf" --save
// Needs pdftotext, which comes with Git for Windows (run it from Git Bash).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const squash = text => text.replace(/\s+/g, '');
const pdfText = (file, mode) => execFileSync('pdftotext', [mode, '-enc', 'UTF-8', file, '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  .replace(/\f/g, '\n').split(/\r?\n/).map(line => line.trimEnd());

function convert(file) {
  const warnings = [];
  // -raw has the right order but no spaces between words; the other modes have the spaces.
  const spaced = new Map();
  for (const mode of ['-layout', '-table', '-simple']) {
    for (const line of pdfText(file, mode)) {
      const pieces = line.trim().split(/\s{2,}/);
      for (const piece of [line.trim().replace(/\s+/g, ' '), ...pieces, line.trim().replace(/^\d+\s+/, '').replace(/\s+/g, ' ')]) {
        if (piece && !spaced.has(squash(piece))) spaced.set(squash(piece), piece);
      }
    }
  }
  const fix = text => {
    const found = spaced.get(squash(text));
    if (!found) warnings.push('spacing not found: ' + text);
    return found || text;
  };

  const lines = pdfText(file, '-raw').map(line => line.trim()).filter(Boolean);
  const at = pattern => lines.findIndex(line => pattern.test(squash(line)));
  const [iIngredients, iMethod, iNutrition] = [at(/^Ingredients$/), at(/^Method$/), at(/^Nutrition/)];
  const minutes = label => {
    const i = at(new RegExp('^' + label + '$'));
    if (i < 0) { warnings.push('no ' + label); return undefined; }
    const value = squash(lines[i + 1]);
    const [, h = 0, m = 0] = /^(?:(\d+)h(?:r|rs|our|ours)?)?(?:(\d+)(?:min|mins|m)?)?$/i.exec(value) || (warnings.push('time? ' + value), []);
    return h * 60 + +m;
  };

  // Ingredients: headings are in capitals.
  const ingredients = {};
  let group = 'Ingredients';
  const known = [];
  for (const line of lines.slice(iIngredients + 1, iMethod)) {
    if (/[A-Z]/.test(line) && line === line.toUpperCase() && !/^\d/.test(line)) {
      group = fix(line);
      group = group[0] + group.slice(1).toLowerCase();
    } else {
      known.push(squash(line));
      (ingredients[group] ??= []).push(fix(line));
    }
  }

  // Method: a number starts a step; lines made only of known ingredients are that step's amounts.
  const isUse = part => known.some(item => item === part || item.startsWith(part + ',') || item.startsWith(part + '('));
  const method = [];
  let part = ''; // a heading inside the method, such as FOR THE TZATZIKI
  let count = 0; // steps so far under that heading
  for (const line of lines.slice(iMethod + 1, iNutrition < 0 ? lines.length : iNutrition)) {
    const start = /^(\d+)\s+(.*)$/.exec(line);
    const parts = line.split(/\s+/);
    if (/^FOR [A-Z &]+:?$/.test(line)) {
      const words = fix(line).replace(/:$/, '');
      part = words[0] + words.slice(1).toLowerCase();
      count = 0;
    } else if (method.length && parts.every(isUse)) {
      method.at(-1).uses.push(...parts.map(fix));
    } else if (start && +start[1] === count + 1) {
      method.push({ part, step: fix(start[2]), uses: [] });
      part = '';
      count++;
    } else if (method.length) {
      if (method.at(-1).uses.length) warnings.push('text after amounts: ' + line);
      method.at(-1).step += ' ' + fix(line);
    } else warnings.push('before step 1: ' + line);
  }

  // After the method: label and amount pairs, then sometimes a Notes section.
  const nutrition = {};
  const notes = [];
  let inNotes = false;
  const footer = lines.slice(iNutrition + 1);
  for (let i = 0; i < footer.length; i++) {
    if (/^Recipefrom/i.test(squash(footer[i]))) break;
    if (footer[i] === 'Notes') inNotes = true;
    else if (inNotes) notes.push(fix(footer[i]));
    else {
      const label = footer[i][0] + footer[i].slice(1).toLowerCase();
      nutrition[label] = footer[++i].replace(/\s*kcal/, ' kcal');
    }
  }
  for (const label of ['Calories', 'Fat', 'Carbs', 'Protein']) if (!nutrition[label]) warnings.push('no ' + label);

  // "300 g Beef mince" -> "300 g | Beef mince", dropping doubled units such as "1 stick Stick celery"
  const UNITS = 'kg|g|ml|l|tbsp|tsp|cm|sticks?|sprigs?|handfuls?|pinch(?:es)?|bunch(?:es)?|cloves?|slices?|tins?|cans?|heads?|knobs?|sheets?|packs?|cups?|pieces?|stalks?|leaves|leaf|splash|drizzle|dash|nests?|thumb|balls?|fillets?|rashers?|tspn|inch';
  const amount = text => {
    const m = new RegExp(`^((?:\\d+ )?[\\d./½¼¾⅓⅔–-]+(?: ?(?:${UNITS})\\b)?)\\s+(.+)$`, 'i').exec(text);
    if (!m) return text;
    const unit = /[a-z]+$/i.exec(m[1])?.[0];
    let name = m[2];
    if (unit && !/^(g|ml|l|kg)$/i.test(unit) && name.toLowerCase().startsWith(unit.toLowerCase() + ' ')) {
      name = name.slice(unit.length + 1).replace(/^of /i, '');
      name = name[0].toUpperCase() + name.slice(1);
    }
    return `${m[1].replace(/tspn$/, 'tsp')} | ${name}`;
  };
  for (const key in ingredients) ingredients[key] = ingredients[key].map(amount);

  const small = /^(and|with|a|the|in|of|on|for)$/;
  const name = path.basename(file, path.extname(file)).toLowerCase().replace(/^1 pan _ /, 'one-pan ').split(' ')
    .map((word, i) => i && small.test(word) ? word : word.replace(/(^|-)([a-z])/g, (_, dash, letter) => dash + letter.toUpperCase()).replace(/-(Pan|Ish)$/, end => end.toLowerCase())).join(' ');
  const id = name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const servesAt = at(/^SERVINGS$/);
  const intro = lines.slice(1, servesAt).filter(line => /[a-z]/.test(line)).map(fix).join(' '); // the title is in capitals
  const written = method.map(({ step }) => step).join(' ');
  const isNew = text => text && !written.includes(text); // some PDFs repeat a method step as the intro or note
  const [prep, cook, total] = ['PREPTIME', 'COOKTIME', 'TOTALTIME'].map(minutes);
  if (total && total !== (prep || 0) + (cook || 0)) warnings.push(`times do not add up: ${prep} + ${cook}, total ${total}`);

  return {
    id, warnings,
    recipe: {
      name, serves: +lines[servesAt + 1], prep, cook,
      proteinType: [], carbType: [], // for the home page filters: fill in by hand, e.g. ["Chicken"] and ["Rice"]
      photo: id + '.jpg', source: '5030', ...(isNew(intro) && intro !== name && { intro }), ingredients,
      method: method.map(({ part, step, uses }) => ({ ...(part && { part }), step, ...(uses.length && { uses: uses.map(amount) }) })),
      nutrition,
      ...(isNew(notes.join(' ')) && { notes: notes.join(' ') }),
    },
  };
}
module.exports = { convert };

if (require.main === module) {
  const { id, recipe, warnings } = convert(process.argv[2]);
  const json = JSON.stringify(recipe, null, 2) + '\n';
  if (warnings.length) console.error('CHECK THESE:\n  ' + warnings.join('\n  '));
  if (process.argv.includes('--save')) {
    const out = path.join(__dirname, '..', 'data', 'recipes', id + '.json');
    fs.writeFileSync(out, json);
    console.log('Saved ' + out);
  } else console.log(json);
}
