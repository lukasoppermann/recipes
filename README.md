# Recipes

A small, fast recipe website built from Markdown files. There's no database and no editor: add or change a recipe by editing a file in `recipes/` and pushing to GitHub.

## Run it

```sh
npm install
npm run dev     # http://localhost:4321
npm test        # scaling and validation tests
npm run build   # static site in dist/
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`, served at https://recipes.lukasoppermann.com. The custom domain is set in the repo's Pages settings, and DNS has a `CNAME` record from `recipes` to `lukasoppermann.github.io`.

## Writing a recipe

Add one Markdown file per recipe to `recipes/`. The format (ingredients, steps, scaling, photos, embedded crusts) is documented in [`docs/recipe-format.md`](docs/recipe-format.md).

## Browsing

- Search matches the title, category and tags.
- Category chips filter the list. Links like `/?category=Brot` work too.
- Tap the heart to favorite a recipe. Favorites are saved in this browser only, with no sync between devices. See them all at `/?show=favorites`.
