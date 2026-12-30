# Recipe format

Each recipe is two Markdown files with the same name, one per language: `recipes/en/roggenbrot.md` → `/en/recipes/roggenbrot/` and `recipes/de/roggenbrot.md` → `/de/recipes/roggenbrot/`. The file name is the URL slug, shared by both languages: use lowercase words joined by hyphens, in the recipe's original language. Write the second language by following [translation.md](translation.md).

A file has two parts:

- **Front matter** (between `---` lines) holds the metadata, the scaling mode and every ingredient. The site renders ingredients as a scalable checklist.
- **Body** (Markdown) holds the steps, notes, tables and photos.

`src/content.config.ts` enforces the front matter. `npm run build` fails on any mistake and names the file. It also fails when a recipe is missing in one language, or when the two files differ in `scale`, `crust`, or any ingredient amount or unit.

## Template

```markdown
---
title: Roggenbrot
description: Einstufige Salzsauerführung mit Kochstück.   # optional, one sentence
category: Brot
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
| `title` | yes | Shown as the page heading. |
| `description` | no | One sentence under the title. |
| `category` | yes | One value, e.g. `Brot`, `Kuchen`, `Pasta`. Becomes a filter chip, so reuse the exact spelling of existing categories in that language. |
| `tags` | no | Lowercase search words, in the file's language. |
| `scale` | yes | See [Scaling](#scaling). |
| `crust` | no | Slug of a crust recipe, the same in both languages. See [Embedded crusts](#embedded-crusts). |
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

Numbers written in step text never scale. Keep every quantity the cook needs in the ingredient list. If a step needs an amount anyway, describe it relative to the ingredient ("ein Drittel des Wassers").

Lists outside the steps section stay normal lists.

## Scaling

Each recipe picks one mode. The category never decides it.

| Mode | Front matter | Reader adjusts | Use for |
| --- | --- | --- | --- |
| Servings | `by: servings`, `base: 4` | Number of servings | Cooking: pasta, soups |
| Total weight | `by: grams`, `base: 1267` | Total weight in g | Bread and doughs |
| Round pan | `by: pan`, `diameter: 26`, `count: 1` | Pan diameter (type it, or pick 7, 13, 26 cm or the recipe's own size from the menu) and number of pans | Cakes and tarts |

- **`grams` base** is the dough weight before baking: the sum of everything that goes into the final dough, counting each stage once. For the example above: 635 g Sauerteig + 240 g Kochstück + 255 g Mehl + 130 g Wasser + 7 g Salz = 1267 g.
- **Pan** scaling uses bottom area and assumes the same depth. Five 13 cm pans = 1.25 × one 26 cm pan. Baking times never change.

## Embedded crusts

A **crust recipe** is a pan recipe that also sets `scale.border`: `true` if its amounts include a 3 cm side wall, `false` if they cover only the bottom.

Another pan recipe can embed it with `crust: <slug>`. The crust's ingredients and steps then appear inline, scaled from the crust's own pan to the reader's pan. A reader toggle for the 3 cm border changes only the crust.

The build fails if the slug doesn't exist, points to a recipe that isn't a crust, or the crust embeds another crust.

## Version history

Save only trials you want to keep. Each is a full recipe in both languages, not a diff. The published pair in `recipes/{en,de}/<slug>.md` is still the only recipe in the index.

1. Before the first trial, copy the published English and German files to `recipes/versions/<slug>/{en,de}/original.md`. Add a short `versionNote` in each language, such as `Original recipe` and `Ursprüngliches Rezept`.
2. Save each trial to `recipes/versions/<slug>/{en,de}/YYYY-MM-DD.md` with a translated `versionNote` describing what changed or how it turned out. If you save more than one trial in a day, use `YYYY-MM-DD-02.md`, then `YYYY-MM-DD-03.md`, etc. Leave older snapshots intact.
3. Update the published pair to match the newest trial in the same PR, without `versionNote`. Adjust relative photo paths for the file location: snapshots use `../../../images/…` instead of `../images/…`. Linked crusts and photos remain shared; the snapshot doesn't freeze those files.
4. To finalize, replace the published pair with the trial you chose or a newly written final recipe. Add an empty `recipes/versions/<slug>/FINAL` file in the same PR. Keep all snapshots in Git. The next deploy removes their pages and Version history links. Old links stop working; this doesn't remove public Git copies or caches.

The technical design exposes the archive while testing. The classic design serves the same published recipe but doesn't have a separate history view.

## Save from your phone

Copy the recipe from ChatGPT into [a Copilot cloud session in GitHub Mobile](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-on-mobile) with this repository selected. This requires Copilot cloud access. You can paste the recipe below this prompt:

### Prompt 1: Save a recipe trial

> Open a pull request in `lukasoppermann/recipes` to save a trial of `<recipe slug>` dated `<YYYY-MM-DD>`. Read `docs/recipe-format.md` and `docs/translation.md`. Preserve the original and existing trials, update the English and German files together, and run `npm test` and `npm run build`. Do not merge. Trial note: `<what changed and how it went>`. Here is the full recipe: …

To finalize, replace the request to save a trial with `Finalize <recipe slug> using <trial ID>` or paste the full new final recipe instead. Review the PR on your phone and merge it to publish. The regular ChatGPT GitHub connection is read-only; it cannot open the PR.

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
5. Save it in the source's language folder, then write the other language per [translation.md](translation.md).
6. Run `npm test` and `npm run build`. The conversion is done when both pass.
7. List any contradictions in the source for the author, e.g. an amount in a step that doesn't match the ingredient list, or a stage that is never added to the final dough. Leave them as written.
