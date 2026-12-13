# LeiYang · Inference Notes

[English](https://lei9yang.github.io/) · [中文](https://lei9yang.github.io/zh/)

Technical notes on LLM inference, multimodal serving in vLLM, and CUDA kernels in SGLang. The site includes interactive examples of address alignment and image normalization.

## Local development

Use Node.js 24 and the pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev
```

Run `pnpm check && pnpm build` to validate the content and generate the static site. Open `dist/index.html` locally with the entire output directory intact. All internal links, fonts, and images use relative paths.

## Writing

Add a Markdown or MDX file in `src/content/notes/en/`. For the Chinese version, use the same filename under `src/content/notes/zh/`. If a translation is missing, the language link opens the corresponding notes index.

```md
---
title: "How do you verify sampling results?"
summary: "A reproducible experiment for checking sampling results."
date: "2026-12-13"
project: "vLLM"
category: "Serving"
illustration: messages
draft: true
---
```

Remove `draft: true` to publish. The archive is ordered by date. The homepage shows three notes sorted by ascending `order` (default 100), then by descending date.

- Choose `memory`, `pixels`, or `messages` for the illustration.
- Set the optional `demo` field to `alignment` or `normalization`. MDX also supports importing a custom Astro component.
- Use the optional numeric `pr` field to link a note to a pull request in `src/data/pulls.json`.
- Edit the profile, links, and experience in `src/data/site.ts`. Theme and typography live in `src/styles/base.css`.

## Inference experiments

The [KV cache study](https://lei9yang.github.io/notes/kv-cache-lru/) and [eight-branch study](https://lei9yang.github.io/notes/eight-branch-inference/) use the `experiment` field for an illustrated header, section navigation and downloads. The interactive figures read their CSV files from `public/experiments/{cache,serving}/` at build time. The site needs no external chart service.

When editing an experiment, keep the plain Markdown downloads (`en.md` and `zh.md`) and the tables in both MDX versions in sync. Keep the source credits and limits of each experiment. The original Chinese archive is preserved in `public/experiments/inference-experiments.zip`. In the published text, the revisit study covers FreeInference weeks 8 and 9, as documented in the [data notes](public/experiments/cache/README.md).

## Deployment

A push to `main` triggers [Publish Inference Notes](https://github.com/Lei9Yang/lei9yang.github.io/actions/workflows/pages.yml). GitHub Actions checks the site, builds the static files and deploys `dist/` to GitHub Pages. The workflow can also be started manually from the Actions tab on `main`.

To persist updated pull request statuses, run `pnpm sync:prs` and commit the updated snapshot. Manual workflows can refresh the statuses for one deployment without writing to the repository.

## Fonts

Newsreader, DM Sans, and IBM Plex Mono are self-hosted. See [font licenses](public/licenses/).
