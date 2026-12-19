# LeiYang’s Blog

[English](https://lei9yang.github.io/) · [中文](https://lei9yang.github.io/zh/) · [Images and credits](ASSETS.md)

The site works offline after a build. Keep the entire `dist` directory together to include all article pages, charts, fonts, and downloads. External links need an internet connection.

About Me contains the portrait, biography, and contact links. Click the portrait to open the full photo. The three sections below it, Research, Blog, and Open Source Activity, start open. Click a heading or focus it and press Enter or Space to toggle it. The site remembers each choice for the current tab. Direct links open the target section. The project names in About Me open a filtered list of contributions.

Closing a section keeps its current search and filters. Each post gets its own row with the cover on the left. On phones the summary wraps below the cover and headline. Compact view hides the covers and summaries.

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

Remove `draft: true` to include the post in the next build. Both the homepage and archive show posts newest first. Use a smaller `order` (default 100) to prioritize a post when dates match. Topic filters are generated from the posts.

- Save a landscape illustration as `src/assets/covers/<slug>.png` using the post filename without its extension. Both languages use the same image. [NoteCover.astro](src/components/NoteCover.astro) generates 360 px thumbnails for mobile and the archive, 648 px homepage covers, and 864 px article covers in WebP format. Choose `memory`, `pixels`, or `messages` for the fallback diagram.
- Set the optional `demo` field to `alignment` or `normalization`. MDX also supports importing a custom Astro component.
- Use the optional numeric `pr` field to link a note to a pull request in `src/data/pulls.json`.

## Updating the homepage

- Edit the profile and contact links in `src/data/site.ts`. The portrait lives in `public/images/portrait-library.jpg` and the banner in `src/assets/tabby.png`.
- Edit shared colors, banner sizing, and typography in `src/styles/journal.css`. Adjust the square portrait crop and responsive layout in `src/styles/home.css`.
- Add a paper in `src/data/research.ts` with a stable ID, title, venue, and bilingual status and summary. The ID doubles as a link target such as [#after-key-up](https://lei9yang.github.io/#after-key-up). For an illustrated card, save a 3:2 PNG in `src/assets/covers/<paper-id>.png` and supply English and Chinese descriptions in `coverAlt`. Research and Blog share the desktop and mobile cover sizes. Papers without artwork use the full row for text.
- Add a contribution to `src/data/pulls.json` with its repository, number, translated titles, status, and event date. The date records the merge, closure, or opening day in China Standard Time (UTC+8). The site calculates the project and status filters from the entries and shows the seven most recent matches first.

## Inference experiments

The [KV cache study](https://lei9yang.github.io/notes/kv-cache-lru/) and [eight-branch study](https://lei9yang.github.io/notes/eight-branch-inference/) use the `experiment` field for an illustrated header, section navigation and downloads. The interactive figures read their CSV files from `public/experiments/{cache,serving}/` at build time. The site needs no external chart service.

When editing an experiment, keep the plain Markdown downloads (`en.md` and `zh.md`) and the tables in both MDX versions in sync. Keep the source credits and limits of each experiment. The original Chinese archive is preserved in `public/experiments/inference-experiments.zip`. In the published text, the revisit study covers FreeInference weeks 8 and 9, as documented in the [data notes](public/experiments/cache/README.md).

## Deployment

A push to `main` triggers [Publish Inference Notes](https://github.com/Lei9Yang/lei9yang.github.io/actions/workflows/pages.yml). GitHub Actions checks the site, builds the static files and deploys `dist/` to GitHub Pages. The workflow can also be started manually from the Actions tab on `main`.

To persist updated pull request statuses, run `pnpm sync:prs` and commit the updated snapshot. Manual workflows can refresh the statuses for one deployment without writing to the repository.

## Fonts

Newsreader, DM Sans, and IBM Plex Mono are self-hosted. See [font licenses](public/licenses/).
