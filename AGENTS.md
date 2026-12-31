# AGENTS.md

Static Astro site that renders the Markdown recipes in `recipes/` to https://recipes.lukasoppermann.com. Pushing to `main` deploys through Vercel (`vercel.json`).

- **Recipe format**: read [`docs/recipe-format.md`](docs/recipe-format.md) before adding, converting or editing anything in `recipes/`.
- **Step amounts**: add [inline ingredient amounts](docs/recipe-format.md#inline-ingredient-amounts) for known quantities when writing, converting or updating recipe steps.
- **Translation**: read [`docs/translation.md`](docs/translation.md) (rules and baking glossary) when writing or updating the English or German version of a recipe.
- **Checks**: a change is done when `npm test` and `npm run build` both pass. The build also validates every recipe.
- **Print styles** for both designs live only in `src/styles/print.css`. The `classic` branch has no copy; `scripts/build-classic.sh` copies the file in at deploy.
- **Scaling math** lives in `src/lib/scale.ts` and runs both at build time and in the browser. Change it together with `tests/scale.test.ts`.
