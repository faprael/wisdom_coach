# Four-card sequence policy
The target is uniformly selected from 10,000 ordered 4-tuples of values 1–10. Repeats are allowed. Partial guesses occupy positions 1 through the guess length, and feedback is the exact position-match count only. The required opener is 1–1–1–1. The game must eventually submit four winning cards.

Optimisation is lexicographic: total cards, sum of submitted face values, Q8+ cards, then guesses. All totals include the final winning submission. The offline search enumerates distinct legal action patterns (only the minimum absent value per position is required), tests seven information/card ranking strategies, solves small endgames exactly, combines their continuations, and performs a shortlist rollout (best candidates by Gini, entropy, maximum branch, and guess length). Exact-endgame sizes 10, 12, 14 and 16 were tested; the best continuation across the four resulting complete policies was merged.

| Policy | Mean cards | Mean face value | Mean Q8+ cards | Mean guesses |
|---|---:|---:|---:|---:|
| Best individual heuristic at threshold 16 | 37.3809 | 142.3734 | 3.5275 | 10.9948 |
| Portfolio at threshold 16 | 37.2182 | 141.2470 | 3.4636 | 11.1482 |
| Rollout at threshold 10 | 36.9819 | 140.2349 | 3.5031 | 11.4569 |
| Rollout at threshold 12 | 36.9712 | 140.3405 | 3.5041 | 11.4195 |
| Rollout at threshold 14 | 36.9565 | 140.6626 | 3.5024 | 11.3353 |
| Rollout at threshold 16 | 36.9484 | 140.4544 | 3.4945 | 11.3580 |
| **Merged historical unweighted policy** | **36.9412** | **140.4026** | **3.4893** | **11.3574** |

Worst case: 50 cards or 16 guesses. The solver is validated over every possible target. This is the best of the tested policies, not a proof of global optimality. Unknown states after manual moves use exact search for up to 12 targets; for 13–80 targets, a shortlist rollout estimates an average; larger unknown states use fast subset-marginal information scoring without an unverified cost estimate.

To reproduce: compile `optimize-four.cpp` with GCC C++17 and `-O3`, running with `EXACT_MAX` set to 10, 12, 14, and 16, writing stdout to separate policy files. Run `node tools/merge-four-policies.cjs policy10.js policy12.js policy14.js policy16.js > dist/sequence4-policy.js`, then `node tests/ui.test.cjs`.
