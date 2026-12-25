# Internal Gentle sequence strategy
Both sequence games use fixed integer quarter-cost units: 1–2 = 4, 3–4 = 5, 5–6 = 6, 7–8 = 7, 9–10 = 8. The decision objective is minimum total weighted cost, then minimum physical card count, combined face value, Q8+ count, and guesses. All costs include the eventual winning full sequence. The displayed card counter and average-card estimates remain physical card counts; the weights are not exposed in the UI.

The offline optimizer evaluates nine information/price rankings, selects a portfolio of candidate continuations, searches small states exactly, and performs a wider rollout of shortlisted moves. It includes the incumbent policy, and the final policy merger chooses the best continuation from independently tested strategy trees by the same weighted objective. Runtime exact endgames and adaptive search use the same weights; the exact lower bound accounts for the weight of each remaining possible winning sequence.

`optimize-gentle.cpp`: build with GCC C++17 `-O3 -DKSIZE=3` or `-DKSIZE=4`. Arguments are five integer weights, exact-endgame limit, shortlist beam width, and an incumbent TSV (one path, length, then card values per line). Stdout is a complete JSON decision tree. `merge-gentle-policies.cjs` merges complete JSON or JavaScript policies, validates all winning targets, and emits a browser-compatible policy. These are bounded searches, not mathematical proofs of global optimality.

Regression checks independently score feedback, replay all 1,000 three-card and 10,000 four-card targets, compare small weighted endgames with exhaustive recursion, and exercise manual deviations and UI persistence. Run `node tests/ui.test.cjs`.

## Deployed benchmark

| Game | Targets | Previous Gentle mean cost | Final Gentle mean cost | Mean cards | Mean Q5+ cards | Mean Q8+ cards | Max cards |
|---|---:|---:|---:|---:|---:|---:|---:|
| Three | 1,000 | 32.28325 | 32.271 | 24.967 | 8.771 | 2.399 | 34 |
| Four | 10,000 | 47.6178 | 47.591875 | 37.2424 | 12.3531 | 3.3695 | 51 |

The final benchmark used exact-endgame limits through 18 and wider shortlists (three-card beam 6; four-card beam 3), with the prior Gentle tree retained as an incumbent. Totals in integer quarter-cost units: 129,084 and 1,903,675 respectively. Every winning sequence was validated; the worst-case physical card count rose from 50 to 51 in the four-card mode, a trade-off under the weighted objective.
