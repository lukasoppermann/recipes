# Recipes

A small, fast recipe website built from Markdown files. There's no database and no editor: add or change a recipe by editing a file in `recipes/` and pushing to GitHub.

## Run it

```sh
npm install
npm run dev     # http://localhost:4321
npm test        # scaling and validation tests
npm run build   # static site in dist/
```

Pushing to `main` deploys to Vercel, served at https://recipes.lukasoppermann.com. Vercel's Git integration builds with the command in `vercel.json` (tests, then the main and classic builds); other branches and pull requests get preview deployments. The custom domain is set in the Vercel project's domain settings, and DNS has a `CNAME` record from `recipes` to the target Vercel shows there.

The `/classic/` build uses the `classic` branch for its design and the deploying branch for its recipes and content schema.

## Writing a recipe

Add each recipe twice, in `recipes/en/` and `recipes/de/`, with the same file name. The site is served at `/en/` (default; `/` redirects there) and `/de/`, with a language switch in the header. Translation rules and a glossary are in [`docs/translation.md`](docs/translation.md). The format (ingredients, steps, scaling, photos, embedded crusts) is documented in [`docs/recipe-format.md`](docs/recipe-format.md).

## Browsing

- Search matches the title, category and tags.
- Category chips filter the list. Links like `/de/?category=Brot` work too.
- Each recipe remembers its size, checkmarks and timers in this browser, across reloads and in both languages. "Reset recipe" below the ingredients restores the original size and clears checks and timers.
- In the current design, checking a step starts the timer on the next step if it has one. You can also start it by hand. Pause to resume or reset; a finished timer keeps its start and finish times until you reset the recipe. A browser alarm may not sound if the recipe is closed, the device is locked, or the browser blocks sound.
- To try the alarm without changing recipe progress, open `/en/recipes/roggenbrot/?test-timer` and start the separate 30-second test timer. Reload to try again.
- Tap the heart to favorite a recipe. Favorites are saved in this browser only, with no sync between devices. They are shared across languages. See them all at `/en/?show=favorites`.
