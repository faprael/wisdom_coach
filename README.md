# Prael's Wisdom Coach

A responsive, vintage Miami Art Deco arcade-inspired companion for four number and card games. All computations happen in the browser; no backend, database, API keys, dependencies or build step are required.

## Game modes

| Mode | Games | Rules |
|---|---|---|
| 3-card sequence | 1–4 | Three ordered numbers, each 1–10; repeated values allowed. Submit one to three cards in order. Feedback counts exact position matches only. Opens with 1–1–1. |
| 4-card sequence | 5 | Four ordered numbers, each 1–10, with the same exact-position feedback and partial-guess rules. Opens with 1–1–1–1. |
| Higher or Lower | 6–9 | Hidden number 1–30; Too High, Too Low or Correct on every guess. Uses cards 1–7 only, at most five per guess; minimises guesses first. |
| Hot & Cold | 10 | Hidden number 1–50; uses the distance-band rules below and cards 1–10, at most five per guess. |

The sequence solvers use an internally optimised adaptive strategy that accounts for card spend and quality, preferring fewer cards and guesses when the predicted weighted cost is within 1% of the best available cost. The weighting is not shown in the interface. They reveal the answer automatically when a single valid sequence remains. For a partial sequence guess, cards always fill the first positions in order. A known answer still needs to be submitted in the underlying game.

### Hot & Cold feedback

On the opening guess:

- Correct: exact match
- Burning: 1–3 away
- Warm: 4–8 away
- Cold: 9–15 away
- Freezing: 16 or more away

From the second guess onward: Correct, Warmer (closer than the previous guess), Colder (further away), or Same (equal distance).

The selectable 1:1:1, 1:1:2, 1:1:5 and 1:2:5 cost models assign weights to Q1–5, Q6–7 and Q8–10 cards respectively. The opening recommendation is model-specific. Actual card tracking is optional.

## Features

- Vintage Miami Art Deco styling, ornate ivory playing cards, tactile arcade controls and streamlined three-stage gameplay.
- Recommended and alternative guesses, manual guess entry, card suggestions, and live progress.
- Disabled impossible feedback options, remaining possible answers, guess history and undo.
- Independent browser-local game state per mode; reset with New Game.
- Collapsible rules and supporting information. All fonts are bundled locally with their license notices.

The sequence policies have been exhaustively tested against every possible target, but they are not a proof of globally optimal strategies. Predictions after manual deviations can be estimates. Higher or Lower is optimised for the fewest guesses; the Hot & Cold opening strategies are calculated offline and later recommendations may be time-bounded.

## Update an existing GitHub repository (Windows PowerShell)

If your existing clone is at `C:\Users\keato\my_app`:

1. Check for local changes and make sure you have committed or safely backed them up before proceeding.
2. Pull the latest commits **before** copying in the ZIP files.

```powershell
Set-Location "$env:USERPROFILE\my_app"
git status
git pull --rebase origin main
```

3. Extract this ZIP into the repository's root (the folder containing `.git`). Allow the archive's files to overwrite older versions. Do not delete the existing `.git` directory. The ZIP contains `dist`, `tests`, `tools`, `.github`, `.gitignore`, `package.json` and this README at its root.

```powershell
Expand-Archive -Path "$env:USERPROFILE\Downloads\Prael-Wisdom-Coach-Miami-Update.zip" -DestinationPath "$env:USERPROFILE\my_app" -Force
git status
git add .
git commit -m "Update Miami styling and sequence solver tolerance"
git push origin main
```

If Git rejects the push as non-fast-forward again, pull/rebase and retry:

```powershell
git pull --rebase origin main
git push origin main
```

If the rebase reports conflicts, stop and resolve them before pushing; use `git status` to inspect them. Do not use a force push to bypass conflicts or remote changes.

## GitHub Pages

If already configured, the included workflow automatically tests and deploys the site whenever you push to `main`. Otherwise, open the repository on GitHub, navigate to Settings → Pages and set the build/deployment source to GitHub Actions. Under Actions, run **Test and publish GitHub Pages** on `main` if it hasn't already run. Only the contents of `dist/` are deployed; all assets use relative paths. A GitHub Pages origin has its own browser-local game history and typically does not share it with another site origin.

## Run locally

Serve the static files over HTTP so the Web Worker can load. With Python installed, open PowerShell in the repository and run:

```powershell
py -m http.server 8000 --directory dist
```

Open http://localhost:8000/ in your browser. Press Ctrl+C to stop the server.

## Testing

With Node.js 22 or newer installed, run:

```powershell
npm test
```

The dependency-free harness tests all four game modes, all 1,000 three-card and 10,000 four-card winning sequences, all 30 Higher or Lower targets, Hot & Cold feedback and solver behaviour, manual guesses, undo, impossible feedback, saved-state restoration, and redesigned interface state.

## Project structure

- `dist/` — complete static site, rule engines, precomputed policies, worker, UI scripts, CSS and locally bundled fonts.
- `tests/` — gameplay and UI regression checks.
- `tools/` — optional offline strategy research/optimisation source and notes (not required to run the app). The historical four-card and Gentle strategy notes describe prior models; practical-tolerance-notes.md documents the current strategy and benchmark.
- `.github/workflows/pages.yml` — automatic test and GitHub Pages deployment.
- `package.json` — dependency-free test command.

This export contains no Git history, credentials, Site hosting metadata, or personal game data.
