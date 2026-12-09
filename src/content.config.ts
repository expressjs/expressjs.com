import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import type { Loader } from 'astro/loaders';
import { SHOW_DRAFTS } from './config/drafts';

/**
 * Wraps a loader so entries with `draft: true` are dropped unless drafts are
 * shown (see `config/drafts.ts`). Filtering here keeps drafts out of every
 * consumer of the collection: routes, OG images, llms.txt, redirects, sitemap.
 */
function withoutDrafts(loader: Loader): Loader {
  return {
    ...loader,
    load: async (context) => {
      await loader.load(context);
      if (SHOW_DRAFTS) return;
      for (const entry of context.store.values()) {
        if (entry.data.draft) context.store.delete(entry.id);
      }
    },
  };
}

const docsCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/docs' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
  }),
});

const apiCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/api' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
  }),
});

const pagesCollection = defineCollection({
  loader: withoutDrafts(glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/pages' })),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    draft: z.boolean().optional(),
  }),
});

const blogCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    date: z.coerce.date().optional(),
    tags: z.array(z.string()).optional(),
    cover: z.string().optional(),
    authors: z
      .array(
        z.object({
          name: z.string(),
          github: z.string().optional(),
        })
      )
      .optional(),
  }),
});

const npmCollection = defineCollection({
  loader: async () => {
    const res = await fetch('https://registry.npmjs.org/express/latest');
    const { version } = await res.json();
    return [{ id: 'express', version }];
  },
  schema: z.object({ version: z.string() }),
});

export const collections = {
  docs: docsCollection,
  api: apiCollection,
  pages: pagesCollection,
  blog: blogCollection,
  npm: npmCollection,
};
