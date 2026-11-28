# Adding a topic

You can add a topic in about 10 minutes. No backend or database setup is needed:

1. Create `docs/<subject>/<topic>.mdx`, for example `docs/mathematics/fractions.mdx`.
2. Copy the frontmatter and section order from [`templates/topic-template.mdx`](./templates/topic-template.mdx). Set `title`, `subject`, `estimatedMinutes`, and `summary`.
3. Write concise **Study notes**, then **Practice**, then **Videos**, then **Images**. Keep the notes readable on a phone and add meaningful alt text to every image.
4. In Practice, use `<FillBlank>` with accepted answers, a hint, and an explanation for every blank. Use `<MCQ>` with an explanation for every option. Use `<WorkedExample>` with a unique `id` and `topicId`. Add at least six topic-specific questions to `<MiniQuiz>` so it can select five at random.
5. Add `<ReportProblem topicId="subject-topic" section="notes" />` and `<FollowAlongNotes topicId="subject-topic" />` below the notes. Follow-along notes are personal and saved only in the current browser.
6. To add images, place files in `static/img/` and use `<Images images={[{src: "/img/your-image.svg", alt: "Describe what the image shows"}]} />`. The gallery adds the deployment base path, requires meaningful alt text, and supports Enter/Space to open, Escape to close, and arrow keys to navigate.
7. To add a video, add an entry to [`src/constants/videos.ts`](./src/constants/videos.ts). Use a clearly named key, paste only the 11-character video ID (not the whole URL), and include its `topicId`, a useful label, optional start/end times, and an accurate `madeForKids` flag. Never use autoplay or encourage artificial engagement.
8. Add an optional prediction and video in the Videos section with `<PredictThenWatch {...VIDEO_LIBRARY.yourKey} predictionId="unique-topic-prompt" prompt="Ask a prediction question." suggestedAnswer="Explain the expected idea." />`. Students may watch without answering; responses and revealed answers are stored only in their browser. The template imports `VIDEO_LIBRARY`.
9. Add or edit topic-specific rescue segments in `RESCUE_CLIPS_BY_TOPIC` in [`src/constants/videos.ts`](./src/constants/videos.ts). Rescue clips are offered after incorrect practice answers; update their start/end times to match the real video after replacing its placeholder ID.
10. The home page daily goal counts a topic once when its notes are viewed or an exercise is attempted. Revision reminders use the fixed 1/3/7/14-day cadence; students self-report whether they recalled the topic. Video viewing never changes goals, XP, streaks, or revision dates.
11. Run `npm run start`, open the topic at 360 px width, and check its notes, prediction, exercise feedback, rescue clips, links, images, and video fallback/player. Use Lighthouse accessibility or Axe DevTools on the home page, Settings, and topic page.
12. Run `npm run typecheck` and `npm run build` before submitting your changes. To preview the generated production site, run `npm run serve`.

The site-wide local search is generated from topic documents and pages during the build. Students can change color mode, text size, animation preference, and streak/XP visibility from the **Settings** page; these preferences are stored only in their browser. The release 1.1 notes, predictions, daily goal, and revision schedule use the separate versioned `study-space-learning-tools-v1` localStorage key.

The mathematics sidebar is generated from `docs/mathematics`. For a new subject, add its sidebar configuration in `sidebars.ts` and a matching subject directory.

## Video and student-data constraints

- Do not add autoplay, loop, mute-play, overlays on the player, or artificial engagement requests. The student chooses whether to watch, like, or subscribe.
- Do not award XP, badges, streaks, or access for video activity. `madeForKids: true` must not be used for watch tracking.
- Keep all progress and settings in browser storage. Never add a server, account, or remote student-progress collection.
- Report links create a pre-filled GitHub issue using the repository URL in `src/constants/site.ts`.

## Deployment

GitHub Pages is built and deployed by `.github/workflows/deploy.yml` after changes reach `main`; the repository Pages source must be **GitHub Actions**. Verify the run in Actions and then check the repository Pages URL. Vercel uses `vercel.json`. See the [README deployment instructions](./README.md#deploy-to-github-pages) for both hosting options.
