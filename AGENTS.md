# AGENTS.md

Static Astro site that renders the Markdown recipes in `recipes/` to https://recipes.lukasoppermann.com. Pushing to `main` deploys through Vercel (`vercel.json`).

- **Recipe format**: read [`docs/recipe-format.md`](docs/recipe-format.md) before adding, converting or editing anything in `recipes/`.
- **Step amounts**: add [inline ingredient amounts](docs/recipe-format.md#inline-ingredient-amounts) for known quantities when writing, converting or updating recipe steps.
- **Translation**: read [`docs/translation.md`](docs/translation.md) (rules and baking glossary) when writing or updating the English or German version of a recipe.
- **Shared parts**: when a recipe repeats another recipe's amounts or steps (e.g. a lemon curd inside a cheesecake), keep both in sync. After editing either, search `recipes/` for the other copy and update it in the same change.
- **Checks**: a change is done when `npm test` and `npm run build` both pass. The build also validates every recipe.
- **Shared with classic**: print styles (`src/styles/print.css`) and the plan-ahead list (`src/components/PlanAhead.astro`) live only on `main`. `scripts/build-classic.sh` copies them into the `classic` branch at deploy, so keep them free of main-only imports.
- **Scaling math** lives in `src/lib/scale.ts` and runs both at build time and in the browser. Change it together with `tests/scale.test.ts`.
