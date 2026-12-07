# Tereza's AI Coding Journal

A weekly journal of staying up to date and improving my AI coding workflows. Each week an agent reads a fixed list of sources and tells me what to adopt, try or ignore. Each entry records what it recommended, what I tried, and what happened.

Inspired by [door 1 of Advent of AI](https://advent.craftlions.ai/2026/day/1/).

## Layout

- `entries/`: one Markdown file per week.
- `experiments.md`: the experiments register shown on every page.
- `build.mjs`: builds one entry page. `node build.mjs entries/2026-w49.md`
- `build-index.mjs`: builds the table of contents. `node build-index.mjs`
- `theme.mjs`: the styles and footer both builds share.
- `figures/<entry name>/`: that week's illustration. Its `out/` folder is what the page build uses. An entry with no folder is built without a figure.
- `check-public.mjs`: checks that no private name appears here. It needs a word list that is not in this repo, and refuses to pass without it.

The pages need only Node, with no packages to install. A push to `main` builds and publishes them with GitHub Pages.
