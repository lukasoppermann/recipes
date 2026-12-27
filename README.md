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

Each recipe is one file in `recipes/`. The file name is the URL: `recipes/lemon-tart.md` → `/recipes/lemon-tart/`.

```markdown
---
title: Spaghetti Carbonara
description: Silky, peppery and done in the time it takes to boil the pasta.
category: Pasta
tags: [quick, weeknight]
scale:
  by: servings
  base: 2
ingredients:
  - 200 g | spaghetti
  - 2 | egg yolks
  - black pepper, to taste
---

Any Markdown here: text, tables, images, notes.

## Steps

1. Bring a large pot of water to a boil.
2. …
```

### Ingredients

- `amount unit | name` scales: `500 g | flour`, `1 1/2 tsp | salt`, `0,5 l | milk`.
- `amount | name` scales without a unit: `2 | eggs`.
- A line without `|` never changes: `salt to taste`, `a pinch of salt`.

Group ingredients by using headings as keys:

```yaml
ingredients:
  Levain:
    - 20 g | sourdough starter
  Dough:
    - 800 g | bread flour
```

Every ingredient gets a checkbox.

### Steps

Lists under a `## Steps` heading (also `## Method` or `## Instructions`) get checkboxes. `### Day 1`-style subheadings inside that section work too. Other lists stay normal.

Amounts written inside step text don't scale. Keep amounts in the ingredient list.

Checkmarks only last while the page is open. They reset when you reopen a recipe.

### Scaling

Each recipe chooses its own scaling mode. The category never decides it.

| Mode | Front matter | What you adjust |
| --- | --- | --- |
| Servings | `by: servings`, `base: 4` | Number of servings |
| Total weight | `by: grams`, `base: 1840` | Total weight in grams (for bread: dough weight before baking) |
| Round pan | `by: pan`, `diameter: 26`, `count: 1` | Pan diameter in cm and number of pans |

Pan scaling uses the bottom area and assumes the same depth. For example, five 13 cm pans need 1.25 × a 26 cm recipe. Baking times are never changed.

### Crusts used in other recipes

A **crust recipe** is a pan recipe that says whether its amounts include a 3 cm border:

```yaml
# recipes/shortcrust-pastry.md
scale:
  by: pan
  diameter: 24
  border: true    # amounts already cover a 3 cm side wall
```

Another pan recipe can use that crust:

```yaml
# recipes/lemon-tart.md
scale:
  by: pan
  diameter: 26
crust: shortcrust-pastry
```

The tart page shows the crust's ingredients and steps inline, so you don't have to switch pages. It also adds a **3 cm crust border** toggle:

- The crust scales from its own original pan and border setting to the pan you choose.
- The border toggle changes only the crust, never the filling.
- The border is a straight 3 cm wall (bottom area + circumference × 3 cm), so it's an estimate.

The build fails with a clear message when a link points to a missing recipe or to a recipe that isn't a crust, or when a crust links another crust.

### Tables and images

Standard Markdown tables work (wide ones scroll sideways on phones).

Put photos in `recipes/images/` and add them anywhere in the text, including inside a step. Indent the image under the step and leave a blank line before it. An italic line right after the image becomes a small caption:

```markdown
## Steps

1. Shape tightly and place seam side up in the banneton.

   ![Shaped dough in a banneton](./images/shaping.jpg)
   *Tight surface tension before the cold proof*
2. Refrigerate overnight.
```

Images are resized automatically and shown with a light warm tone. There's no cover image.

## Browsing

- Search matches the title, category and tags.
- Category chips filter the list. Links like `/?category=Bread` work too.
- Tap the heart to favorite a recipe. Favorites are saved in this browser only, with no sync between devices. See them all at `/?show=favorites`.

## Photos

The two included photos are from Wikimedia Commons and need credit, which is shown in the caption under each one:

- `carbonara.jpg`: [2015-04-23 Spaghetti Carbonara anagoria](https://commons.wikimedia.org/wiki/File:2015-04-23_Spaghetti_Carbonara_anagoria.JPG), CC BY 3.0
- `chocolate-cake.jpg`: [00 Chocolate Cake](https://commons.wikimedia.org/wiki/File:00_Chocolate_Cake.jpg), CC BY 2.0

Replace them with your own photos whenever you like.
