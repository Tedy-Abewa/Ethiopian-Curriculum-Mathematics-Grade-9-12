# Study Space

Study Space is a free, static learning platform built with Docusaurus 3, TypeScript, and MDX. It has no backend, database, or login. Students learn from short topic notes, interactive practice, YouTube videos, and image galleries.

Progress (including attempts, correctness, topic status, streak, XP, and weak spots), follow-along notes, prediction responses, daily goals, and revision schedules are stored in this browser. Settings are stored locally as well. XP is awarded only once for a correct exercise answer; watching videos never earns XP or unlocks content. Progress can be exported to or imported from a JSON file.

## Requirements

- Node.js 20 or newer
- npm

## Run and build locally

```bash
npm ci
npm run start
```

Open the local URL printed by Docusaurus. Topic content lives in `docs/<subject>/<topic>.mdx`; follow [CONTRIBUTING.md](./CONTRIBUTING.md) or start from the [topic template](./templates/topic-template.mdx).

Before submitting a change, run:

```bash
npm run typecheck
npm run build
```

The static output is written to `build/`. Preview that exact output with:

```bash
npm run serve
```

## Accessibility and mobile checks

- Check the home page, Settings, and a topic at a 360 px viewport width. Confirm that there is no horizontal page overflow and that controls remain usable by keyboard.
- Run Lighthouse accessibility or Axe DevTools on the locally running site, including a topic page and Settings.
- Check that image galleries open and close with the keyboard, return focus to the selected thumbnail, and have descriptive alt text.

## Deploy to GitHub Pages

The workflow at `.github/workflows/deploy.yml` builds with Node.js 20 and deploys the `build/` artifact when changes are pushed to `main`; it can also be started manually.

1. In the GitHub repository, open **Settings → Pages** and set the build and deployment source to **GitHub Actions**.
2. Push the workflow and site changes to the `main` branch.
3. Open the repository’s **Actions** tab and confirm that the **Deploy Docusaurus to GitHub Pages** workflow completes successfully.
4. Visit `https://tedy-abewa.github.io/Ethiopian-Curriculum-Mathematics-Grade-9-12/` and check the home page and a topic page. A deployed site that still shows the default Docusaurus starter means the new `main` branch changes have not been deployed.

The `url`, `baseUrl`, `organizationName`, and `projectName` in `docusaurus.config.ts` are configured for this repository. Update those values if the repository or deployment URL changes. The `gh-pages` branch is generated deployment output; do not use it as the source branch for site edits.

## Deploy to Vercel

Import the repository into Vercel and use the included `vercel.json`. It installs dependencies with `npm ci`, builds with `npm run build`, and serves the `build/` directory. The Docusaurus config uses a root base URL on Vercel and the project path on GitHub Pages.

## Content and video setup

Add and manage YouTube links in `src/data/videos.json` with `npm run video:add -- <url> --node <node-id>`. The `/videos` page lists curriculum links, and `/videos-admin` is available during development to copy commands and snippets. WatchCard loads the official privacy-enhanced player only after a click. Unknown Made for Kids status disables watch tracking.

Release 1.1 adds per-topic personal notes, optional predict-then-watch prompts, targeted rescue clips after incorrect answers, a daily topic goal, and local spaced revision after 1, 3, 7, and 14 days. Students can watch without answering a prediction, and video activity never affects goals or revision.

For new material, video policy details, image requirements, and report links, see [CONTRIBUTING.md](./CONTRIBUTING.md).
