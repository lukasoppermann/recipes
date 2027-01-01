# Translation

Every recipe ships in English (`recipes/en/`) and German (`recipes/de/`). The file the author wrote is the **source**; the other is a translation of it. Translate the whole file: title, description, category, subcategories, tags, plan-ahead lines, ingredient names, group titles and body.

## Rules

- **Numbers stay identical.** Amounts, units, temperatures, times and sizes are copied as written. Grams stay grams and °C stays °C in both languages. The only units that change are spoons and pinches: `TL` ↔ `tsp`, `EL` ↔ `tbsp`, `Msp.` ↔ `pinch`. The build fails when ingredient amounts or units differ.
- **Item label:** translate `scale.item` for `by: items` recipes. Everything else in `scale` stays identical.
- **Same structure.** Same ingredient groups in the same order, same number of lines, same steps, same `###` stages, notes and photos.
- **Experiment marks** (`~~…~~` and `<ins>…</ins>`, see [Experiments](recipe-format.md#experiments)) are on the same lines in both files.
- **Step heading:** `## Zubereitung` in German, `## Method` in English.
- **Categories, subcategories and tags:** reuse the existing spelling in that language (check the other files in the folder). Tags are lowercase.
- **Contradictions** in the source (e.g. a step amount that doesn't match the ingredient list) are translated as written and reported to the author, never silently fixed.
- **Use the glossary** below. A term marked *keep* stays German in English text; explain it once, where it first appears in the body.
- Change both files in the same commit when editing a recipe.

## Glossary

| German | English | Notes |
| --- | --- | --- |
| Anstellgut | starter | The sourdough culture you keep and feed. |
| Anstellgut-Reste | sourdough discard | Starter removed before feeding, used for flavour rather than rise. |
| tourieren | laminate | Folding dough in thirds to build layers. |
| Sauerteig | sourdough | The ripe, mixed sourdough that goes into the main dough. |
| Vorstufe | sourdough stage | A stage before the main dough. Use "pre-ferment" only for yeasted stages (Vorteig, Poolish, Biga). |
| Vorteig | pre-ferment | Yeasted pre-dough. Keep *poolish* and *biga* as is. |
| Hauptteig | main dough | |
| Kochstück | Kochstück | *keep.* Flour cooked with water into a paste. Explain once as "cooked flour paste". |
| Brühstück | Brühstück | *keep.* Grains or flour scalded with boiling water, not cooked. Explain once as "scald". |
| Quellstück | soaker | Seeds or grains soaked in cold water. |
| Salzsauerführung | salt-sour method | Single-stage sourdough with salt added to slow it down. |
| einstufig / mehrstufig | single-stage / multi-stage | |
| Gare | proof | Stückgare = final proof; Stockgare = bulk fermentation. |
| Teigling | loaf | The shaped, unbaked dough. Use "dough" before shaping. |
| rundwirken | shape a boule | A round loaf. |
| langwirken | shape into a batard | |
| Schluss | seam | The closed underside after shaping. |
| Gärkorb | proofing basket | |
| lupfen / stürzen | tip out | Turning the loaf out of the basket. |
| Maserung | crackled pattern | The flour pattern on the crust of rye breads. |
| Krume | crumb | |
| Kruste | crust | |
| mit Dampf backen | bake with steam | |
| schwaden | add steam | |
| Roggenmehl 1150 | rye flour type 1150 | German flour types stay as numbers. Same for Weizenmehl 550 → wheat flour type 550. |
| Vollkornmehl | wholegrain flour | Roggenvollkornmehl → wholegrain rye flour. |
| Dinkel | spelt | |
| Grundmenge | base amount | The amount the recipe is written for. |
| Teigtemperatur | dough temperature | |
| Form | pan | Springform → springform pan. |
| Boden | crust | For cakes and tarts. Mürbeteig → shortcrust pastry. |
| Füllung | filling | |
| Std. / Min. | h / min | |
| Msp. (Messerspitze) | pinch | Unit; the build treats them as equal. |
| Tartring | tart ring | |
| Ober-/Unterhitze | top and bottom heat | Umluft → fan oven. |
| Sablé | sablé | French shortbread-style pastry. |
