# Apex Strategy Lab · Phase 3 decision report

**1,568 of 2,000 focused decisions (78.4%)** finished within 0.01 s of the quickest available option. Mean time lost to the best choice in hindsight was **1.27 s**. A strategy could pick the fastest option infrequently and still save time on average, as Silverstone demonstrates.

These are measured results from seeded browser-engine simulations run with Node.js. They assess the app against its own simulated outcomes. Real lap telemetry, independent physical calibration and human decision data were unavailable.

[Raw paired trials](trials.csv) · [Evaluation plan](PROTOCOL.md) · [Scenario settings](scenarios.js) · [Batch code](batch.js) · [Interactive report after deployment](https://m9vvv.github.io/apex-strategy-lab/analysis/)

## 1 · Which decisions held up?

Each setting used 500 distinct evaluation seeds. Each seed generated one 12-car field and one hidden sequence of showers, flags and passing draws. We compared the mean time over 12 separate forecast paths per action before replaying all four actions against that hidden sequence. This produced **8,000 realized replays** plus 96,000 forecast runs. No trial was excluded.

The focused comparison holds pit count equal in the first three rows. At Spa it allows the choice to avoid a stop. A hit includes any option finishing within 0.01 s of the best. Time lost is the chosen elapsed time minus the minimum on that seed, including misses. The 95th percentile describes a costly outcome.

| Scenario | Hits | Rate and 95% interval | Within 1 s | Mean lost | 95th percentile lost |
|---|---:|---:|---:|---:|---:|
| Catalunya dry | 498/500 | 99.6% (98.6–99.9%) | 100% | <0.001 s | 0.00 s |
| Catalunya cautions | 378/500 | 75.6% (71.6–79.2%) | 82.6% | 1.42 s | 9.44 s |
| Silverstone rain | 233/500 | 46.6% (42.3–51.0%) | 48.0% | 3.17 s | 7.19 s |
| Spa GT3 | 459/500 | 91.8% (89.1–93.9%) | 93.0% | 0.50 s | 4.19 s |

Across the four equally weighted exercises, 1,335 decisions won outright, 233 tied for best and 432 missed. 80.9% were within one second. The 95th percentile loss was 7.27 seconds. The worst miss cost 17.98 seconds at Spa on seed 400068. This sample weights each exercise equally and does not estimate the mix of conditions in a racing season.

## 2 · Does the forecast beat a simple strategy?

Always pitting immediately achieved 54.7% across the focused tests. Positive savings favor the forecast. Intervals describe paired differences over the same seeds.

| Scenario | Immediate stop hit rate | Forecast choice counts | Mean saving vs immediate stop (95% interval) |
|---|---:|---|---:|
| Catalunya dry | 96.6% | 484 pit now, 16 delay | 0.0029 s (0.0013 to 0.0045) |
| Catalunya cautions | 75.6% | 500 pit now | 0 s, identical decisions |
| Silverstone rain | 46.6% | 500 pit now | 0 s, identical decisions |
| Spa GT3 | 0% | 463 stay out, 37 wait for wet | 17.68 s (17.48 to 17.89) |

**The average gain of 4.42 seconds came almost entirely from avoiding an immediate stop at Spa.** Against the stronger Spa baseline of always keeping the existing slicks, the estimated advantage fell to 0.08 seconds (95% interval −0.04 to +0.20). That interval crosses zero. The sample does not establish a reliable advantage over simply staying out at Spa.

### Catalunya · 10 laps from P6 after lap 18

Pit for hards immediately or extend the medium stint by four laps. Both dry exercises used a 45°C track. In the stress test, the mixed caution risk was 12% per eligible lap, with three laps per event. The forecast chose the early stop on every stress-test seed. It hit 153 of 158 times without a caution lap and 225 of 342 times with a caution lap. Extending can become valuable when a flag reduces pit loss. Immediate stops averaged 0.32 s quicker than delaying, with a paired interval from −0.12 to +0.77 s. The difference is uncertain.

### Silverstone · 10 laps from P6 after lap 18

Pit for intermediates now or after four more laps. Initial wetness was 21%, with 65% shower risk in laps 1–4 of the window. Rain arrived in 322 runs. The early stop hit in 231 of those 322, and only 2 of 178 dry outcomes. **Pitting immediately still saved 3.35 seconds on average versus delaying** (95% interval 2.22 to 4.48). The forecast ranked mean time, so a few large savings could outweigh more frequent small losses.

- Seed 300001 stayed dry. The early stop took 945.29 s and the delayed stop 938.61 s. The early choice lost 6.68 s.
- Seed 300004 saw rain. The early stop took 985.13 s and the delayed stop 1,016.91 s. The early choice saved 31.78 s.

### Spa GT3 · 14-lap finish proxy from P4

Compare fresh mediums now, keep existing mediums, or fit wet-weather tires at the first observed crossover. All used Save fuel. With 34 kg available, 14 balanced laps would require 36.4 kg. Saving requires 33.488 kg. A 60% shower forecast produced rain in 289 trials (57.8%). On all 211 dry seeds, waiting for wet and staying out produced the same action. The hit rate dropped to 248/289 (85.8%) when rain arrived. This is a fixed-distance exercise approximating the final 34 minutes, with no timed finish or refueling.

## 3 · Why the four-option panel scores higher

The second score evaluates the fastest mean over **all four** live options on each seed. It picked a fastest or tied action on **1,845/2,000 trials (92.25%)**. Of those hits, 1,461 were ties. Only 384 wins were unique.

| Scenario | Panel hits | Tied hits | Mean lost | Mean absolute elapsed-time error |
|---|---:|---:|---:|---:|
| Catalunya dry | 500 | 500 | 0.00 s | <0.01 s |
| Catalunya cautions | 492 | 492 | 0.01 s | 51.12 s |
| Silverstone rain | 394 | 258 | 0.31 s | 36.90 s |
| Spa GT3 | 459 | 211 | 0.50 s | 24.08 s |

In a dry window, waiting for a wet crossover and simply staying out often coincide. Deferring a required stop beyond the cutoff can also make a plan appear quicker. A high ranking score can coexist with large elapsed-time errors when a caution slows everyone. Treat the panel as a short-window comparison. Only the Spa test runs to the simulated finish.

## 4 · Tire audit

In the original Barcelona Plan A run, lap 10 to 11 added 0.05062 s of medium degradation and removed 0.05120 s of fuel cost. The net change of −0.00058 s disappeared at normal display precision. At the lap 24 stop, worn mediums carried 1.2544 s in tire cost. The hard out-lap carried 1.8000 s before the pit charge, falling to 0.8775 s on its second lap. Lower age and a declining cold penalty explain the crossover. Use Stats to inspect those terms, and Fuel-corrected to remove the fuel contribution. Temperatures and mass-dependent wear in the new live model can shift the crossover.

## 5 · Reproduction and limitations

Run `node --test`, then `node analysis/batch.js` from the repository root. Run `node analysis/check.js` to verify the CSV. The dashboard reads that file directly. The CSV uses seconds and positions. The choice and panel columns record forecasts. Rain is a 0/1 outcome and caution_laps counts affected laps. Seeds 100001–100500, 200001–200500, 300001–300500 and 400001–400500 correspond to the table order. The separate forecast seeds exceed ten million. The candidate field and observed state are shared, and no hidden future event is passed into the forecast.

Hit-rate intervals are Wilson score intervals. Paired mean intervals use the sample standard deviation of seed-level differences divided by √500 and multiplied by 1.96. Percentiles use nearest rank. Intervals treat seeded trials within a scenario as independent and measure simulation sampling uncertainty only. The 12-path forecast, fixed rival policies, one-shower approximation, four scenario designs and model coefficients introduce other sources of error. No adjustment for multiple exploratory comparisons was applied.

The next validation priority is a held-out full-distance test with legal pit obligations on both branches. A real-world accuracy claim would also require independent stint, weather and pit data.
