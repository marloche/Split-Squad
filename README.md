# Split Squad

A playful gym split tracker PWA. Pick a split, log your sets, and Squaddie keeps you on track. It also shows whether each muscle gets 10-20 hard sets a week.

## Dev
```
npm install
npm run dev        # local dev server
npm test           # unit tests (rotation, weekly volume, adherence, import)
npm run build      # icons + type check + production build in dist/
npm run preview    # serve dist/ to check the built app
```

## Deploy (GitHub Pages)
Pushing to `main` runs `.github/workflows/pages.yml`, which tests, builds and deploys. Before the first deploy, turn on Pages in the repo settings and choose **GitHub Actions** as the source. The app's address will be `https://marloche.github.io/Split-Squad/`.

## Install on iPhone
Open the app in Safari, then go to Share and choose **Add to Home Screen**. The home-screen app has its own storage, separate from Safari's. Use Settings, then **Save a copy** for backups.

## Edit the data
- `src/data/splits.ts` holds the preset splits: days, exercises, sets and reps. `week` is the Monday-Sunday layout used by the "Skip it" missed-day setting.
- `src/data/exercises.ts` holds the exercise library. Each exercise has a primary muscle (counts 1 set) and secondary muscles (count at the indirect weight).
- `src/data/targets.ts` holds the weekly set bands (10-20) and the RIR cutoff for a "hard" set.

## Look
The theme is **Ring the Bell**, a strongman carnival. Drawings are in `src/ui/art.ts`, and colors and fonts are in the `:root` block of `src/style.css`. Titles use Ranchers (SIL Open Font License, in `public/fonts/`); numbers always use the system font.

## Data
Everything is saved in localStorage under the key `split-squad-save`, with weights stored in lb. Nothing leaves the device. Every cache and storage name starts with `split-squad-` because other apps share the marloche.github.io origin.
