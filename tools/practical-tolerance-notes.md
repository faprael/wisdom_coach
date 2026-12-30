# Practical tolerance for both sequence games

The card tier weights remain unchanged (quarter cost units 4, 5, 6, 7, 8). The new internal selection rule evaluates the full remaining game including the winning submission. It computes the lowest weighted cost available for that state, then admits candidate continuations with total weighted cost no more than 101% of that anchor. Among those continuations, it selects fewest physical cards, then fewest guesses, then least weighted cost, combined face value, Q8+ count, numerical guess order. A deterministic strict anchor avoids non-transitive pairwise tolerance comparisons.

The offline optimizer (optimize-tolerance.cpp) uses exact action enumeration at 12 or fewer remaining sequences, with nondominated immediate weight/card choices for equivalent partitions. It computes the strict and practical policies simultaneously. For larger states it uses the union of actions in the incumbent and previous Gentle, alternate tier-weight and low-card policy trees. The strict action paired with its practical children remains admissible: the children's permitted extra weight is bounded by 1% of their own strict cost, and the current move itself is unchanged. At each state the chosen strategy progresses every nonwinning feedback branch. The emitted complete strategy is independently replayed against every possible target, with total costs checked against the root score. This is a bounded portfolio search above 12 candidates, not proof of global optimality.

For manual deviations the JavaScript engines use the same strict/practical recursion for small states. On larger states with a rollout estimate, the cutoff is relative to the lowest available estimated weighted cost (not a proof of the actual future cost). For very large off-policy four-card states the existing fast search remains in place without an unsupported full-game cost estimate. User-facing rule descriptions and counters do not expose the weighting model.

## Benchmarks across all uniformly likely targets

| Tolerance | 3-card mean physical cards | 3-card mean guesses | 3-card mean weighted cost | 4-card mean physical cards | 4-card mean guesses | 4-card mean weighted cost |
|---|---:|---:|---:|---:|---:|---:|
| Previous released model | 24.967 | 10.076 | 32.27100 | 37.2424 | 11.8586 | 47.591875 |
| 0.25% | 24.932 | 10.034 | 32.27650 | 37.2089 | 11.7558 | 47.603700 |
| 0.50% | 24.910 | 9.904 | 32.30025 | 37.1468 | 11.6418 | 47.631875 |
| **1.00% (selected)** | **24.853** | **9.739** | **32.36575** | **37.0832** | **11.5343** | **47.697200** |

The chosen 1% ceiling gives actual increases of approximately 0.29% and 0.22% in average weighted cost versus the prior release, respectively. Average Q8+ spend changes from 2.399 to 2.398 in the three-card game and 3.3695 to 3.4156 in the four-card game. Mean face values change from 94.398 to 96.008 and from 135.6417 to 137.9156. Worst-case physical cards and guesses are unchanged (34/13 and 51/17).

For the reported specific state, first position 6 and last two positions in {8,9,10}, the strict cost of 1–8 is 523 quarter units over nine targets; 6–8–8 is within the tolerance at 524, uses 75 rather than 78 physical cards and 25 rather than 29 guesses. The new recommendation is 6–8–8 even after manually replaying the original history.

Reproduce the final search by compiling optimize-tolerance.cpp with -O3 -std=c++17 and -DKSIZE=3 or -DKSIZE=4, then passing 100 12 followed by the full prior strategy trees as TSV (path, card count, each card value). The program emits a complete JSON policy and reports strict/practical and independently replayed totals. The existing policy modules embed the chosen validated trees. Run node tests/ui.test.cjs to validate exact feedback, endgame decisions, all targets, manual deviations and UI behaviour.
