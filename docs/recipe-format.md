# Recipe format

Each recipe is two Markdown files with the same name, one per language: `recipes/en/roggenbrot.md` → `/en/recipes/roggenbrot/` and `recipes/de/roggenbrot.md` → `/de/recipes/roggenbrot/`. The file name is the URL slug, shared by both languages: use lowercase words joined by hyphens, in the recipe's original language. Write the second language by following [translation.md](translation.md).

A file has two parts:

- **Front matter** (between `---` lines) holds the metadata, the scaling mode and every ingredient. The site renders ingredients as a scalable checklist.
- **Body** (Markdown) holds the steps, notes, tables and photos.

`src/content.config.ts` enforces the front matter. `npm run build` fails on any mistake and names the file. It also fails when a recipe is missing in one language, or when the two files differ in `scale` (except the translated `item` label), `crust`, or any ingredient amount or unit.

## Template

```markdown
---
title: Roggenbrot
description: Einstufige Salzsauerführung mit Kochstück.   # optional, one sentence
category: Brot
subcategories: [Roggen, Sauerteig]              # optional
tags: [roggen, sauerteig]                                 # optional
scale:
  by: grams
  base: 1267
ingredients:
  Vorstufe:
    - 283 g | Roggenvollkornmehl
    - 6 g | Salz
  Hauptteig:
    - 635 g | Sauerteig aus der Vorstufe
    - Mehl für die Arbeitsfläche
---

## Zubereitung

### Vorstufe

1. Alles vermischen und 12–16 Std. bei 20 °C gehen lassen.

### Hauptteig

1. …
```

## Front matter

| Field | Required | Notes |
| --- | --- | --- |
| `title` | yes | Shown as the page heading, and on the card unless `cardTitle` is set. |
| `description` | no | One sentence under the title. Shown on the card unless `cardDescription` is set. |
| `cardTitle` | no | Shorter title for the recipe card. Must fit on two lines on a small phone (about 22 characters, e.g. `Berliner Sauerteigbrot`). Keep the words that identify the recipe. Longer card titles shrink to fit two lines, so shorten instead where you can. Set it in both languages when the `title` is longer. |
| `cardDescription` | no | Short phrase for the card that describes the finished dish: texture, look and taste, not the method (e.g. `Airy and crusty with a bold sourdough tang.`). It sits below the category and is cut off after two lines, so keep it to about 40 characters and don't repeat the title. Set it in both languages when the `description` is longer. |
| `category` | yes | One main category, e.g. `Brot`, `Kuchen & Tartes`, `Pasta`. Becomes a top-level filter, so reuse the exact spelling of existing categories in that language. |
| `subcategories` | no | Kind of recipe within the category, e.g. `Roggen`, `Sauerteig`, `Curds`, `Füllungen`. Shown as filters after picking the category; readers can combine several. Reuse existing spellings. |
| `tags` | no | Lowercase search words, in the file's language. |
| `scale` | yes | See [Scaling](#scaling). |
| `crust` | no | Slug of a crust recipe, the same in both languages. See [Embedded crusts](#embedded-crusts). |
| `planAhead` | no | Make-ahead overview for multi-part recipes, shown first in the method. See [Plan ahead](#plan-ahead). |
| `ingredients` | yes | A list, or groups of lists. See [Ingredients](#ingredients). |

Unknown fields fail the build.

## Ingredients

One line per ingredient:

| Line | Behaviour |
| --- | --- |
| `283 g \| Roggenvollkornmehl` | Amount, unit, `\|`, name. Scales. |
| `2 \| Eier` | No unit. Scales. |
| `1 1/2 tsp \| Salz`, `0,5 l \| Milch` | Fractions and decimal commas work. |
| `Salz nach Geschmack` | No `\|`, so it never changes. |

Details such as temperature go after the name, separated by a comma: `283 g | Wasser, 50 °C`.

Use **groups** when a recipe has stages, such as a pre-ferment, a cooked flour paste (Kochstück) or a main dough. Each key becomes a small heading in the ingredient panel. Quote keys that contain a colon or start with a special character:

```yaml
ingredients:
  'Vorstufe (12–16 Std. bei 20 °C)':
    - 283 g | Roggenvollkornmehl
  Kochstück:
    - 60 g | Roggenvollkornmehl
```

Every ingredient gets a checkbox.

## Steps

Lists under a level-2 heading named `Zubereitung`, `Anleitung`, `Steps`, `Method` or `Instructions` get checkboxes. Inside that section:

- Use `### Stage name` subheadings that match the ingredient groups.
- Use a numbered list for actions. Indent a `-` list under a step for details; it stays part of that step.
- Use a plain paragraph for background that isn't an action, e.g. ratios or why a stage exists.
- Use a `>` blockquote for a variant or warning, e.g. "Ohne Kochstück: …".

Use [inline ingredient amounts](#inline-ingredient-amounts) when a step uses a known quantity. Other numbers in step text, such as times and temperatures, never scale.

Lists outside the steps section stay normal lists.

Do not add a separate timeline or schedule table to a recipe. Keep timing guidance in the relevant steps. The one exception is the [`planAhead`](#plan-ahead) overview for multi-part recipes.

When writing or converting a recipe, add a timer to each step with an actionable wait that has a stated duration. Put the marker at the end of the step's main text:

```markdown
1. Cover the dough.
2. Let it rest for 30 minutes. <!-- timer:30m -->
3. Proof for 75–90 minutes. <!-- timer:75m-90m -->
```

Use one timer per step, with a whole number of seconds (`s`), minutes (`m`) or hours (`h`), up to 7 days. A range rings at both ends; checking off the step cancels any remaining alert. For a step with a stated approximate duration, use that duration as a reminder and keep the readiness cue in the text. Don't guess a duration for cues like “until golden” on their own. Skip crossed-out steps.

A fixed timer can have a prep reminder, for example `<!-- timer:45m; prep:5m; Prepare the dough for the oven -->`. It rings with that instruction 5 minutes before the end, then rings again at the end. The instruction is optional; `<!-- timer:45m; prep:5m -->` uses “Prepare now.” Use a prep reminder only when the lead time is known. The lead time must be shorter than the timer, and cannot be combined with a range.

Match the timer and any reminder times in both languages, and translate the prep instruction. Keep all timing and prep instructions in the visible recipe: Classic, print and readers without JavaScript only get the recipe text. Leave overnight waits, recipe-wide estimates and package-relative times as plain instructions. Put the timer where the wait starts, not on the later check step.

### Inline ingredient amounts

Keep the ingredient list as the source of truth. In a step, wrap just the amount and unit in a span. Use the exact ingredient name from front matter, preceded by `Group|` for grouped recipes. Leave the ingredient wording outside the span.

- For the full amount, copy the base quantity from the ingredient list. The build rejects a mismatch.
- For an even split, “half the sugar” and “the other half” can stay in prose. They refer to the current scaled total. Prefer “half” to “50%” in the instructions.
- For other known fractions or percentages, calculate the amount from the listed base quantity and mark it with `data-portion`. Each portion must be smaller than the total and in the same unit. Mark the remainder too if it is known. When the steps use up the ingredient, check that the portions add up to its listed total; the build does not add them up.
- For approximate or adjustable amounts, keep the range or cooking cue in prose. Don't guess an exact split.
- Keep technique measures in prose, such as tempering gelatine with spoonfuls of the cream. They stay the same at every size.
- Use corresponding markers in both languages, with each file's ingredient names, groups and units. The current design scales the amounts with the checklist. Classic and pages without JavaScript show the base amounts written in the steps.

For `300 g | sugar` in the `Dough` group, two-thirds is 200 g and the remaining third is 100 g:

```markdown
1. Add <span data-ingredient="Dough|sugar" data-portion>200 g</span> sugar.
2. Add the remaining <span data-ingredient="Dough|sugar" data-portion>100 g</span> sugar.
```

## Scaling

Each recipe picks one mode. The category never decides it.

| Mode | Front matter | Reader adjusts | Use for |
| --- | --- | --- | --- |
| Servings | `by: servings`, `base: 4` | Number of servings | Cooking: pasta, soups |
| Total weight | `by: grams`, `base: 1267` | Total weight in g | Bread and doughs |
| Output volume | `by: ml`, `base: 500` | Finished volume in ml | Drinks, where the reader wants a certain amount in the cup |
| Item count | `by: items`, `base: 8`, `item: Scones` | Number of items; `item` is the field label | Things counted by the piece, where one isn't a serving: scones, rolls, cookies |
| Round pan | `by: pan`, `diameter: 26`, `count: 1` | Pan diameter (type it, or pick 7, 13, 26 cm or the recipe's own size from the menu) and number of pans | Cakes and tarts |

- **`grams` base** is the dough weight before baking: the sum of everything that goes into the final dough, counting each stage once. For the example above: 635 g Sauerteig + 240 g Kochstück + 255 g Mehl + 130 g Wasser + 7 g Salz = 1267 g.
- **`ml` base** is the water you pour in. Treat it as the amount of coffee you get, even though the grounds hold some back, so the number matches what the reader expects.
- **`items` base** is a whole number. Translate `item` (e.g. `Brötchen` ↔ `Rolls`); `base` stays the same in both files.
- **Steps:** servings and items change by 1. Total weight and output volume change by 50 and snap to the 50 grid, so 1267 g goes to 1300 g or 1250 g.
- **Pan** scaling uses bottom area and assumes the same depth. Five 13 cm pans = 1.25 × one 26 cm pan. Baking times never change.

## Plan ahead

Multi-part recipes, such as a cake with a crust, filling and topping, can list what to prepare ahead and how early. It shows first in the method as a numbered checklist, separate from the steps. Write one line per part, starting with a linked label that points at the part's `###` heading:

```yaml
planAhead:
  - '[Teig](#teig): bis zu ein paar Tage vorher zubereiten und einfrieren.'
  - '[Am Serviertag](#lemon-curd-verarbeiten): Curd auftragen und dekorieren.'
```

- The anchor is the heading in lowercase, with spaces as hyphens and other punctuation removed, e.g. `### Lemon Curd verarbeiten` → `#lemon-curd-verarbeiten`. Headings from an embedded crust work too. The build fails if an anchor matches no heading on the page.
- Keep the list in the same order as the recipe's parts. Reorder the parts (and their ingredient groups) if the best working order differs.
- Quote each line. Keep the detailed timing in the steps too; the list is an overview. Don't use it for single-part recipes.

## Embedded crusts

A **crust recipe** is a pan recipe that also sets `scale.border`: `true` if its amounts include a 3 cm side wall, `false` if they cover only the bottom.

Another pan recipe can embed it with `crust: <slug>`. The crust's ingredients and steps then appear inline, scaled from the crust's own pan to the reader's pan. A reader toggle for the 3 cm border changes only the crust.

On the combined page, the method is split into parts: the crust's steps appear under a linked "Crust: …" heading, and the recipe's own `## Method` heading is shown as "Filling". Put steps that belong to the base, such as a chocolate coating, in the crust recipe.

The build fails if the slug doesn't exist, points to a recipe that isn't a crust, or the crust embeds another crust.

## Experiments

Mark what you're trying out, so the original stays visible:

| Change | Write | Shows as |
| --- | --- | --- |
| Remove a line | `~~old line~~` | Crossed out, disabled checkbox |
| Add a line | `<ins>new line</ins>` | Orange bar and a "Neu"/"New" label |
| Change a line | `~~old line~~`, then `<ins>new line</ins>` directly below | Both of the above |

```yaml
Hauptteig:
  - ~~255 g | Roggenmehl 1150~~
  - <ins>280 g | Roggenmehl 1150</ins>
```

```markdown
9. ~~Bei 220 °C ca. 60 Minuten backen.~~
10. <ins>Bei 230 °C ca. 55 Minuten backen.</ins>
```

- Wrap the **whole** ingredient line or the whole step text. Marking only part of a step (`~~176 g~~ 130 g`) is just styled text; the step stays a normal step.
- Struck amounts still scale, so they show what the old amount would be at the chosen size.
- A `grams` base counts only the lines that aren't struck through. Update `base` when an experiment changes the dough weight.
- To go back to the original, delete the new line and remove the `~~`. To keep an experiment, delete the struck line and remove the `<ins>` tags.
- Mark the same lines in both languages; the build fails otherwise for ingredients.

## Photos and tables

For a recipe card illustration, place a transparent WebP at `src/assets/recipe-cards/<slug>.webp`. Both languages use the same file. Recipes without one show a generic drawing.

Put photos in `recipes/images/`, shared by both languages, and reference them relatively (`../images/…`). Photos work anywhere in the body, including inside a step: indent the image under the step, with a blank line before it. An italic line right after the image becomes its caption.

```markdown
1. Rundwirken, bis eine glatte Kugel entsteht.

   ![Rundgewirkter Teigling](../images/teigling.jpg)
   *Glatte Oberfläche vor der Gare*
```

There's no cover image. Credit photos you didn't take in the caption.

Standard Markdown tables work and scroll sideways on phones.

## Converting a recipe someone pasted

1. Map each stage to one ingredient group and one `###` subsection with the same name.
2. Move every quantity into the ingredient list. Keep the source wording, language and units; fix only obvious typos.
3. Turn alternative amounts such as "255 g (315 g ohne Kochstück)" into the main amount plus a `>` variant note under that stage, labelled "für die Grundmenge".
4. Calculate the `grams` base from the final dough as described in [Scaling](#scaling).
5. Add [inline ingredient amounts](#inline-ingredient-amounts) for known quantities and [timers](#steps) for actionable waits given in the source.
6. Save it in the source's language folder, then write the other language per [translation.md](translation.md).
7. Run `npm test` and `npm run build`. The conversion is done when both pass.
8. List any contradictions in the source for the author, e.g. an amount in a step that doesn't match the ingredient list, or a stage that is never added to the final dough. Leave them as written.
