# Apex Strategy Lab roadmap

## Phase 1 • Functional foundation — implemented

Responsive browser lab, eight editable dry race presets, deterministic lap simulation, three compounds, nonlinear degradation, fuel mass and consumption, pit service, manual comparisons, exact one- and two-stop search, telemetry, stint timelines, Catalunya snapshot, local saves and model tests.

## Phase 2 • Live race strategist — implemented

- Live race state, competitor policies, pace variation, timing tower, gaps, positions, lap/event stepping, pit now or extend, pace selection, fuel saving and tire preservation.
- Seeded dirty air and passing model, Catalunya P6 traffic and matched pit-window comparisons against an identified rival.
- Custom circuit profiles, sector grip gains, passing difficulty and traffic intensity. Stats beside Telemetry in both views.

## Phase 3 • Dynamic conditions — implemented

- Progressive rainfall, drainage, drying, uncertain forecasts, wetness, intermediates and wets, crossover decisions and dynamic pit windows.
- Safety cars, VSC, full-course yellow, configurable duration and probability, field compression, restarts and changed fuel, wear and pit loss. Tested cumulative probability as 1 − (1 − p)^n for independent laps. Consider red flags later.
- Spa rain exercise with 34 minutes left, 60% chance of rain in 15–20 minutes and limited fuel. Compare fresh slicks, saving and waiting. Uses a 14-lap approximation until timed GT3 racing in Phase 4.

- Temperature, thermal damage, fuel-corrected pace and a reproducible 2,000-decision benchmark.

## Models 3.1 and 3.2 • Implemented

- Live track map with eight circuit outlines, shared clock, driver and turn filters, pit projection and playback controls.
- Optional event-specific pace and sector profiles for F1, WEC and IMSA. See [source coverage and checks](SOURCES.md). The single-model field still uses simulated tire, fuel and pit behavior.

## Phase 4 • Race engineer and multiclass racing

See [implementation and limits](MODEL4.md). 4.2 adds event-matched classes, independent standings, traffic costs, closing speeds, map filters and class forecasts.

- Configurable GT3, GTP, Hypercar and prototype rules, timed finishes, multiclass closing speeds and class positions. Fuel-limited stints, capacity, flow, single/double tire stints, optional concurrent service, repairs and short versus full fills.
- Road America six-hour GTP scenario at lap 74. Compare pitting now with four more laps. Check 74.4 kg / 2.5 kg/s = 29.76 s and the isolated caution benefit 0.18 × 24 s = 4.32 s.
- IMSA mixed-class wet crossover at lap 85 of about 110. Compare slicks, legal intermediates and a combined fuel/tire stop. Refine sector effects in Phase 6.
- Test refueling, race-clock completion, regulations and capacity constraints.

## Phase 5 • Advanced probabilistic analysis — implemented

See [Strategy Analysis and the validation report](MODEL5.md). The in-app tutorial covers every mode and how to read results.

Seeded worker-based Monte Carlo with matched exogenous events and 100–5,000 runs. Vary weather, race control, traffic, degradation, pace, pit times and opponents. Report distributions, means, medians, standard deviations, ranges, percentiles, confidence intervals, position changes, podiums and wins. Compare expected performance, points and downside risk. Add reproducibility and probability tests. Search target stop counts through six and beyond for endurance races, with adaptive decisions as constraints evolve.

## Phase 6 • Advanced tools — planned

Challenge mode with an explanation before revealing results and a quantitative debrief based on information available at decision time. Race replay, decision and pit history, predicted versus realized outcomes, matched-seed comparisons, versioned saves and CSV/JSON reports. Refine thermal degradation, transient tire temperature, sector weather, driver changes and stint limits.
