# Phase 5 · Strategy Analysis

Open **Tutorial** for a seven-chapter introduction. To try a forecast, select **Engineer → GTD Pro rain → Strategy Analysis**. Change the objective to rerank the same sample. Use **Use plan**, check the next service on the pit wall and press **Run lap** to commit. Manual changes cancel the plan.

## What runs

Engineer automatically runs Quick after each decision. Select Quick (100), Standard (500), Detailed (1,000) or Engineering (5,000) per strategy. Up to four workers take indexed blocks. Browsers without module workers run one matched trial at a time between UI updates. Changing the race or leaving Engineer stops pending work. Cancel discards unfinished blocks. New laps return to Quick and keep the chosen priority and forecast seed. A 24-hour race with 24 cars can take considerable time.

Each trial clones the current state, including laps already underway. All alternatives share the same draws keyed by future seed, channel and car, lap, stop or time slot. Trial numbers start at 1. The future seed is `(forecastSeed + 104729 × trial + 733 × completedLaps) mod 2³²`. Race and forecast seeds serve different purposes. Increasing sample size preserves earlier draws.

- Current conditions are held through the observed two-minute slot. A green slot cannot start a caution retrospectively. New cautions are independent by slot and last two slots. A currently observed yellow can carry over. The separate eight-minute expected value assumes any new caution can be used for a stop. At Road America, 18% × 24 s = 4.32 s.
- Each hour allows one shower. An observed dry surface rules out onsets that would already have produced water. A shower in progress continues from its age and current water reading. Weather, sector drying and race control are simplified. The hourly shower shape resets at the hour.
- The [calibration data](SOURCES.md) use the selected car, series, event, circuit and class. With at least four pit samples, forecasts resample centered green-stop residuals clipped before recentering to −2…+4 s in F1 and −9…+12 s in endurance. Otherwise scatter is uniform ±0.7 or ±2.5 s. Three or more stint trends inform the wear spread, bounded at ±14% with ±4% extra scatter. Otherwise a ±13% prior replaces the historical component.
- Close-crossing data adjust traffic cost with weight n/(n+80) and a bounded ±35% effect. Remaining assumptions include ±35% traffic variation, ±3% burn, ±2.5% stint energy, driver noise, and a shared track change of −0.585…+0.315 s at the finish. Rivals vary their pace, rotation, reserve margin, tire reuse and F1 pit timing. Adaptive calls use the sampled car rates. This assumes the team can recognize those rates. Parameter spread represents uncertainty around the base race model.
- The search includes Adaptive, fixed stop delays around now and the next constraint, equal-spacing targets through six stops where feasible and longer endurance targets from estimated range. Additional policies explore full and short fills, one to three fuel stints on a set, saving, earlier relief and caution stops. Targets can change with service obligations, weather, fuel and energy. Fixed calls commit to their first window then revert to adaptive. The finite search cannot establish a global optimum.
- The separate Strategy Lab optimizer still enumerates dry one- and two-stop solutions. Live Race keeps its short tactical preview. Its model and race state are separate from Engineer.

## Reading the comparison

Fewer failures rank first. The engineer withholds a recommendation if every policy failed at least once. The selected objective breaks ties, followed by mean adjusted time. Zero observed failures still leaves uncertainty.

The finish clock is absolute simulated race time in seconds. To compare different distances, adjusted time adds `(reference laps − completed laps) × event median lap` to the finish clock. The reference is the F1 lap target or the player's starting lap plus estimated remaining laps, fixed across a decision. In timed races this approximates equal-distance pace. Inspect laps and rank as well. **Lowest downside** minimizes the 95th percentile of adjusted time. Position, wins and points use class rank. The illustrative points schedule is 25/18/15/12/10/8/6/4/2/1 for P1–10 and zero otherwise. It is a practice objective across series.

- Times, positions and stop counts summarize finishes. Win, podium, gain, loss, points and DNF include all trials in the denominator. Gain and loss compare classified finishes with current class rank. Failures have a separate probability and earn zero points.
- Gaps use only same-seed pairs that both finish. A negative gap favors that row over the objective leader. The approximate 95% interval is the mean difference ± 1.96 sample standard errors. Win frequencies have Wilson intervals. Sampling intervals omit model uncertainty and multiple-comparison effects. Selecting a winner can inflate its apparent lead.
- Percentiles use linear interpolation. The shaded 5th–95th bands show outcomes at the first crossing at or after each tenth of remaining time or distance, through the finish. Fuel is cumulative burn from the decision. A tire replacement can make the life band jump. Sensitivity is Pearson correlation with adjusted time. Constant factors display zero. Causes can overlap.
- CSV contains one row per policy and trial. JSON includes the initial state, options, samples, failures and summaries. The exports stay local.

## Validation report

### Matched decision benchmark

**Phase 5 led on mean adjusted time in 11 of 12 states.** Across the 12 equally weighted states the mean saving was 13.22 s and the median was 9.79 s. Large IMSA gains drive the average. Nine of the twelve approximate intervals exclude zero in favor of Phase 5. The one F1 reversal, 0.28 s, is inside its ±0.31 s sampling interval.

Each row compares the top Phase 4 call from commit `37d4016` (12 runs) and the Phase 5 Quick call (100 runs). Both chosen policies were evaluated in 200 fresh matched Phase 5 futures per state, 2,400 pairs in total. The evaluation seed is the race seed plus 770,000. Positive savings favor Phase 5. These are four selected situations, each repeated with three seeds. The pairs share starting states. The simulation uses Phase 5 assumptions and may favor policies optimized under those assumptions. These results cannot measure how often a real team would make the right call.

| Situation | Seed | Phase 4 | Phase 5 | DNF 4 | DNF 5 | Pairs | Saving, s | 95% ± s |
|---|---:|---|---|---:|---:|---:|---:|---:|
| IMSA wet | 42 | Adaptive | Pit now | 0 | 0 | 200 | 15.23 | 3.78 |
| IMSA wet | 751 | Extend 2 | Single stint | 0 | 0 | 200 | 1.62 | 1.86 |
| IMSA wet | 9803 | Keep tires | Short fill | 0 | 0 | 200 | 41.85 | 0.20 |
| IMSA fuel | 42 | Extend 4 | Single stint | 0 | 0 | 200 | 19.77 | 7.38 |
| IMSA fuel | 751 | Extend 4 | Single stint | 0 | 0 | 200 | 24.79 | 7.08 |
| IMSA fuel | 9803 | Pit now | Caution window | 0 | 0 | 200 | 31.22 | 9.29 |
| F1 | 42 | Adaptive | Caution window | 0 | 0 | 200 | 2.28 | 0.94 |
| F1 | 751 | Adaptive | Caution window | 0 | 0 | 200 | 1.66 | 0.75 |
| F1 | 9803 | Adaptive | Caution window | 0 | 0 | 200 | -0.28 | 0.31 |
| WEC | 42 | Adaptive | Caution window | 0 | 0 | 200 | 4.34 | 2.00 |
| WEC | 751 | Extend 18 | Caution window | 0 | 0 | 200 | 15.58 | 2.95 |
| WEC | 9803 | Adaptive | Short fill | 0 | 0 | 200 | 0.55 | 0.62 |

IMSA uses the GTD Pro rain and GTP fuel exercises. F1 uses a 2025 Alpine A525 at Barcelona after 20 laps, 45% rain per hour and 3% caution per two minutes. WEC uses a 2026 Ferrari 499P at Spa after eight laps of a one-hour practice race, with 40% rain and 4% caution.

**Interval diagnostic.** In the GTD Pro seed 42 state, Pit now was faster than Extend 4 in 91.7% of 10,000 fresh pairs. The mean advantage was 3.24 ± 0.26 s. Across 100 separate batches of 100 pairs, 93 of the nominal 95% intervals contained that reference mean. The reference itself has sampling error. This checks one fixed comparison inside the simulator.

### Independent historical checks

[Rebuild the samples](SOURCES.md) to reproduce the checks. For each car-event with at least four training stops, a median fitted to the first three quarters predicted the final quarter. The range column measures how often those later stops fell between the training minimum and maximum. Its expected coverage for exchangeable continuous draws is (n−1)/(n+1), averaged over test cases. This is a check on the raw stop distribution. The actual forecast uses bounded residuals.

| Series | Held-out stops | Mean absolute error | Inside range | Expected | Later races tested | Mean absolute error in caution count |
|---|---:|---:|---:|---:|---:|---:|
| IMSA | 943 | 8.27 s | 90.5% | 92.4% | 8 | 1.93 |
| WEC | 173 | 16.35 s | 68.2% | 76.6% | 5 | 2.83 |
| F1 | 4 | 1.45 s | 25.0% | 60.0% | 18 | 1.18 |

Caution counts were forecast with only earlier races at the same circuit in the same series, scaled to the observed race duration. The WEC pit-loss errors are substantial. Four F1 stops cannot establish reliability. Timing does not isolate service tasks, tire behavior, traffic or fuel use. Direct fuel logs and historical outcomes for unchosen strategies are unavailable.

Run `npm test` for engine checks. To repeat the benchmark, extract `git archive 37d4016` into a separate directory and run `node analysis/phase5.js /path/to/extracted-directory` from this checkout.
