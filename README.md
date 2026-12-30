# Arnside Recipes

A recipe site with filters, and tick-off lists for ingredients and method. It is a set of ready-made pages hosted on Cloudflare, with Cloudflare Access as the login.

## Preview on this computer

    npm start

Then open http://localhost:3000. Save a file and refresh to see a change. Press Ctrl+C to stop. Changes in `src/` need a restart.

## Publish

Push to GitHub and Cloudflare rebuilds the site.

| Cloudflare build setting | Value |
|---|---|
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Build variable | `PUBLISH_RECIPES` = `yes`, added only after Access is on |

Without that variable, the build only makes a "coming soon" page. Access is the only thing keeping the site private, so don't switch it off while the recipes are live.

## Folders

| Folder | What it holds |
|---|---|
| `data/recipes/` | One `.json` file per recipe |
| `data/photos/` | Recipe photos |
| `views/` | The page layouts |
| `public/` | The stylesheet and browser script |
| `src/` | The code that turns recipes into pages |
| `scripts/` | Preview, build, and the PDF conversion tools |
| `pdfs/` | The original recipe PDFs. Kept on this computer only |
| `dist/` | The finished site, made by the build |

## Add a recipe

Copy a file in `data/recipes/`, give it a new name using lowercase letters, numbers and dashes, and edit it. Put its photo in `data/photos/` and write the photo's exact file name on the `"photo"` line.

To start from a PDF, run these from Git Bash:

    node scripts/convert-pdf.js "pdfs/SOME RECIPE.pdf" --save
    node scripts/extract-photo.js "pdfs/SOME RECIPE.pdf" data/photos/some-recipe

Then check the recipe file and fill in `proteinType` and `carbType`. If the photo was saved as `.png`, change the `"photo"` line to match.
