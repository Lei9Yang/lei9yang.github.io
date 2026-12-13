import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const notes = defineCollection({
  loader: glob({base: './src/content/notes', pattern:'{zh,en}/**/*.{md,mdx}'}),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    date: z.string().regex(/^\d{4}-\d\d-\d\d$/),
    project: z.string(),
    category: z.string(),
    illustration: z.enum(['memory','pixels','messages']).optional(),
    experiment: z.enum(['cache','serving']).optional(),
    demo: z.enum(['alignment','normalization']).optional(),
    pr: z.number().int().positive().optional(),
    order: z.number().default(100),
    draft: z.boolean().default(false)
  })
});
export const collections = { notes };
