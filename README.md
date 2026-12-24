# Prael's Wisdom Coach

A responsive, browser-based game companion for finding a hidden number from 1 to 50 while balancing card usage and card rarity. The Miami-themed app uses the updated distance-band and equal-distance feedback rules, with a model-specific opening guess calculated by exhaustive optimisation.

## Features

- Recommended and alternative guesses, with selectable card-cost models.
- Opening feedback: Burning (1–4 away), Warm (5–8 away), Cold (9–15 away), or Freezing (16+ away). An exact match is Correct.
- From the second guess onward: Warmer, Colder, Same (equal distance), or Correct.
- Suggested combinations of one to five cards with values from 1 to 10.
- Optional actual-card tracking, including Q8+ cards and cards spent.
- Remaining possible answers, history, undo and new-game controls.
- Local browser session persistence and a Web Worker for more advanced recommendations.

## Optimised opening guesses

The five opening recommendations for each model were calculated offline across all 50 equally likely targets. They minimise the expected total weighted cost of completing the game, including the opening move. The calculation includes the new four distance bands, Correct, and later Warmer/Colder/Same feedback. Allowing non-informative repositioning moves did not improve the five best results.

| Model | Default opener | Expected total cost |
| --- | ---: | ---: |
| 1:1:1 | 30 | 10.98 |
| 1:1:2 | 28 | 16.24 |
| 1:1:5 | 33 | 23.20 |
| 1:2:5 | 25 | 29.98 |

The app selects the opener according to the current model and retains manually chosen guesses. Later browser recommendations are still time-bounded and may be estimates.

## Run locally

No build tools, dependencies, backend, API key or database are required. Serve the `dist/` directory over HTTP so that the Web Worker can load reliably.

With Python 3 installed, open a terminal in this project directory and run:

```sh
python3 -m http.server 8000 --directory dist
```

On Windows, use `py -m http.server 8000 --directory dist` if `python3` is unavailable.

Visit <http://localhost:8000/>. Press Ctrl+C in the terminal to stop the server.

## Publish on GitHub Pages

1. Extract the ZIP into a local folder. Create an empty GitHub repository named `praels-wisdom-coach`. Do not initialise it with a README, since this package already includes one.
2. Open a terminal in the extracted project folder (where this README is located).
3. Run these commands, replacing `YOUR-USERNAME` with your own GitHub username (or organisation):

   ```sh
   git init -b main
   git add .
   git commit -m "Add Prael's Wisdom Coach"
   git remote add origin https://github.com/YOUR-USERNAME/praels-wisdom-coach.git
   git push -u origin main
   ```

   GitHub may require sign-in or authenticated Git credentials. Alternatively, use GitHub Desktop to publish the local repository with all folders, including `.github`.

4. In the GitHub repository, go to **Settings → Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
5. Go to **Actions → Test and publish GitHub Pages → Run workflow**, select the `main` branch and run it. If GitHub prompts you to enable Actions, enable it. A successful run first tests the app, then publishes it.
6. Once the deployment succeeds, open the URL displayed under **Settings → Pages**. For a normal project repository without a custom domain it will normally be:

   `https://YOUR-USERNAME.github.io/praels-wisdom-coach/`

Subsequent commits pushed to `main` trigger the included deployment workflow. Relative asset paths support GitHub Pages project subdirectories. The workflow uploads only the static app in `dist/`, not the source repository's private configuration.

GitHub Pages is a static website host; by default the deployed site is publicly accessible. Repository visibility and Pages access controls depend on your GitHub plan and settings. This export contains no existing user sessions or credentials.

Official reference: [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Run tests

Install Node.js (22 or newer recommended), then run:

```sh
npm test
```

The dependency-free test harness covers opening recommendations, all 127,500 target/guess/previous-guess combinations, the Same branch, all 200 target/model games, independent solver comparison, real worker messages, actual-card tracking, invalid guesses, contradiction handling, completion, undo, model changes, migration and reset.

## Project structure

```text
dist/
  index.html          App layout and controls
  style.css           Responsive Miami-inspired theme
  app.js              Gameplay UI, history and session state
  engine.js           Card-cost and recommendation algorithms
  worker.js           Asynchronous recommendation solver
tests/
  ui.test.cjs         Gameplay regression tests
.github/workflows/
  pages.yml           Test and GitHub Pages publishing workflow
.gitignore
package.json          Dependency-free test command
README.md
```

## Data and deployment notes

All game data stays in the browser's local storage. The new feedback rules use a new session key; the previous rules' stored history remains untouched and preference settings are carried forward. Games saved under the 9–14 Cold band with Burning, Warm or Correct opening feedback can continue. Games with a Cold or Freezing opening, and games from the original higher/lower rules, start fresh because boundary feedback cannot be translated reliably. Data from the original hosted version does not automatically transfer to the new GitHub Pages origin. No external libraries or services are required to play.

The solver and interface implement the revised feedback rules. No installable PWA features have been added.
