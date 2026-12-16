# Race engineer • Models 4.0, 4.1, 4.3 and 4.4

Open **Engineer** for the vehicle model and timed sessions. Choose an event or use the GTP fuel and GTD Pro rain practice scenarios. **Race setup & engineer** in the lab opens the selected historical car. The lab and Live Race retain the previous benchmark engine. Their plans and custom fields stay separate. Engineer races last until reload.

**Run lap** applies the displayed call. **To decision** pauses before a service call or on a flag change. **Simulate to finish** automates later laps. **Use plan** loads a forecast alternative. Manual changes cancel it. The map plays one simulated lap. The timing table shows last crossings.

## Vehicle evidence

See [archive sources](SOURCES.md). Run tools/stints.py from the same cache after tools/history.py. The key includes track, event date, series, class and vehicle. There are 4,344 qualifying runs and 3,837 paired stop observations. Runs end at pit entry, last 8–65 laps and have at least 80% green observations before entry. A stop uses adjacent green in/out laps less twice the nearby non-pit median. This includes warm-up, traffic and driver effects. A stint between stops does not prove a tire change or a full tank.

- Published values apply to 38 profiles. See [Spa 2025 D24](https://www.dailysportscar.com/wp-content/uploads/2025/05/Hypercar-BOP-FIA-WEC-2025-Spa.pdf), [D23](https://www.dailysportscar.com/wp-content/uploads/2025/05/LMGT3-BOP-FIA-WEC-2025-Spa.pdf) and [Daytona 2024 IWSC 24-28](https://www.dailysportscar.com/wp-content/uploads/2024/01/2024-Daytona-Rolex-24-GTD-PRO_GTD-BoP.pdf). LMGT3 uses base mass before entry ballast. Daytona volume uses assumed density 0.75 kg/L. The minimum full-fill time scales linearly for partial fills. [2026 WEC disclosure limits](https://www.dailysportscar.com/2026/04/16/what-we-do-and-dont-know-about-hypercar-bop-in-2026.html) preclude carrying earlier limits forward.
- F1 acceleration and braking use the upper and lower 5% tails of half-second speed changes. Slow speed uses the tenth percentile. Endurance uses trap speeds when available and class-relative sector shares as proxies. The setup model weights straight, corner, braking and acceleration changes by assumed time shares. Wing increases drag, fuel cost and corner grip. Suspension and pressure affect warm-up and wear. Brake balance affects braking and wear. Added ballast increases mass cost.
- Range uses the upper quartile of historical stop spacing shrunk toward the same event and class. Green burn estimates 96.7% tank use over this range, adjusted for drag. F1 starts from 96.5% of assumed usable fuel over race distance. Mass sensitivity scales with circuit distance and modeled vehicle mass. Observed pace drift only modifies wear within bounds because fuel and driver effects are confounded. Absolute tank masses, thermal curves, setup coefficients and consumption remain engineering assumptions unless explicitly sourced.

## Rules and limitations

F1 uses a fixed leader lap count, no refueling, one driver and two different dry compounds unless rain tires are used. Timed events finish when the leader crosses after expiry. Trailing cars finish on their next crossing. WEC defaults to sequential fuel and tire work, IMSA to concurrent work. Energy and physical fuel are separate resources replenished during the same stop. Service takes the longer of driver change and scheduled work plus repairs. Lane loss is charged separately. Energy represents a virtual stint allocation, not battery charge. Driver rotation uses a configurable rolling six-hour limit. The day/night cycle is a local-time approximation.

These are single-class educational presets. They omit event-specific driver grading, minimum drive times, full caution and pit closure procedures, scrutineering and multiclass traffic. Race duration, weather, driver limits, flow and crew service are editable. The two Road America exercises are synthetic snapshots. The GTP exercise uses 38 s green or 14 s caution lane loss before service. Adding 74.4 kg at 2.5 kg/s takes 29.76 s. Its caution setting gives 18% over four independent two-minute trigger slots. The isolated expected lane saving is 4.32 s. Actual strategies can span different windows.

## What was validated

Checks uses an early median to predict the final quarter of each sample. Stint and pit checks require four observations. Pace uses the previous archive split. The error is mean absolute deviation from the prediction, normalized by event median for pace.

| Metric | Later observations | Profiles meeting target | Target |
|---|---:|---:|---:|
| Pace | 32,295 | 124 / 472 | <1% |
| Stint length | 1,078 | 52 / 238 | <2 laps |
| Pit loss | 930 | 60 / 231 | <2 s |
| Fuel | Unavailable | Unknown | <3% |

Most historical baselines miss these goals. No measured fuel logs were available. The checks measure historical stability. They cannot establish the accuracy of setup effects or pit recommendations.

The engineer ranks feasible candidates by mean finish time plus a median-lap penalty per lap behind the leader across 12 paired simulated futures. The approximate 95% intervals use the paired standard error times 2.201. They exclude model uncertainty and selection effects. The four-lap comparison is an early versus delayed stop opportunity. It cannot guarantee a pass. Predicted rejoin uses current gaps and extrapolated crossing times. A forecast is conditional on the assumed field, traffic, weather and pit policies.
