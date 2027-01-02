import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { parseIngredient } from './lib/scale';

const ingredient = z.string().transform((line, ctx) => {
  try {
    return parseIngredient(line);
  } catch (error) {
    ctx.issues.push({ code: 'custom', message: (error as Error).message, input: line });
    return z.NEVER;
  }
});

const ingredientList = z.array(ingredient).min(1);

const ingredients = z.union([
  ingredientList.transform((items) => [{ title: null as string | null, items }]),
  z
    .record(z.string(), ingredientList)
    .transform((groups) => Object.entries(groups).map(([title, items]) => ({ title, items }))),
]);

const scale = z.discriminatedUnion('by', [
  z.strictObject({ by: z.literal('servings'), base: z.number().positive() }),
  z.strictObject({ by: z.literal('grams'), base: z.number().positive() }),
  z.strictObject({ by: z.literal('items'), base: z.number().int().positive(), item: z.string().min(1) }),
  z.strictObject({ by: z.literal('ml'), base: z.number().positive() }),
  z.strictObject({
    by: z.literal('pan'),
    diameter: z.number().positive(),
    count: z.number().int().positive().default(1),
    border: z.boolean().optional(),
  }),
]);

const recipes = defineCollection({
  loader: glob({ pattern: '{de,en}/*.md', base: './recipes' }),
  schema: z.strictObject({
    title: z.string().min(1),
    description: z.string().optional(),
    cardTitle: z.string().min(1).optional(),
    cardDescription: z.string().min(1).optional(),
    category: z.string().min(1),
    subcategories: z.array(z.string().min(1)).default([]),
    tags: z.array(z.string()).default([]),
    scale,
    crust: z.string().optional(),
    planAhead: z.array(z.string().min(1)).min(1).optional(),
    ingredients,
  }),
});

export const collections = { recipes };
