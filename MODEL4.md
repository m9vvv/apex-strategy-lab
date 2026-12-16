# Race engineer • Models 4.0–4.4

Open **Engineer** for the vehicle model and timed sessions. Choose an event or use the GTP fuel and GTD Pro rain practice scenarios. **Race setup & engineer** in the lab opens the selected historical car. The lab and Live Race retain the previous benchmark engine. Their plans and custom fields stay separate. Engineer races last until reload.

**Run lap** applies the displayed call. **To decision** pauses before a service call or on a flag change. **Simulate to finish** automates later laps. **Use plan** loads a forecast alternative. Manual changes cancel it. The map plays one simulated lap. The timing table shows last crossings.

## 4.2 · Multiclass racing

The Engineer selects opponents from the same race date, circuit and championship. WEC runs Hypercar alongside LMGT3 at Spa from 2024 onward. In 2023 the supported pairing is Hypercar and LMP2. IMSA supports GTP, LMP2, GTD PRO and GTD. Formula 1 stays single-class. Entries reuse models when the class runs out of distinct profiles. Numbers on the map are simulation IDs. LMP2 uses prototype estimates with 950 kg assumed mass and no virtual energy allowance.

Grid positions are in class. Prototypes start first. Timing sorts classified cars by completed laps and crossing time and shows separate gaps to the overall and class leaders. A timing filter retains the overall place and keeps your cyan marker on the map. The overall leader triggers a shared finish. Lapped cars finish on their next crossing. Strategy comparisons use the class leader for lap deficits and report both class and overall rank.

**Traffic** estimates the next two laps using relative lap rates, including the delay of the selected pit call. A blue advisory means a faster class is closing. Closing speed uses circuit length and the difference in reciprocal lap times. A predicted meeting occurs when relative progress next reaches an integer lap. Sector timing places the encounter. The model excludes pit time and suppresses new pass costs during cautions. It ignores rate differences below 1.5% of the player's lap rate. The average-speed approximation can disagree with the map’s within-sector movement.

The simulator adds an estimated 0.32 s for catching or 0.14 s for yielding, multiplied by 1.24 in sector two or 0.90 elsewhere and increased for closing speeds under 30 km/h. These are illustrative assumptions. Each car evaluates encounters independently at its crossing. Counts are estimates from that driver's perspective. They do not certify completed passes or reproduce official blue flag decisions. Class-specific traffic is included once in total traffic loss.

## Vehicle evidence

See [archive sources](SOURCES.md). Run tools/stints.py from the same cache after tools/history.py. The key includes track, event date, series, class and vehicle. There are 5,507 qualifying runs and 4,953 paired stop observations. Runs end at pit entry, last 8–65 laps and have at least 80% green observations before entry. A stop uses adjacent green in/out laps less twice the nearby non-pit median. This includes warm-up, traffic and driver effects. A stint between stops does not prove a tire change or a full tank.

- Published values apply to 38 profiles. See [Spa 2025 D24](https://www.dailysportscar.com/wp-content/uploads/2025/05/Hypercar-BOP-FIA-WEC-2025-Spa.pdf), [D23](https://www.dailysportscar.com/wp-content/uploads/2025/05/LMGT3-BOP-FIA-WEC-2025-Spa.pdf) and [Daytona 2024 IWSC 24-28](https://www.dailysportscar.com/wp-content/uploads/2024/01/2024-Daytona-Rolex-24-GTD-PRO_GTD-BoP.pdf). LMGT3 uses base mass before entry ballast. Daytona volume uses assumed density 0.75 kg/L. The minimum full-fill time scales linearly for partial fills. [2026 WEC disclosure limits](https://www.dailysportscar.com/2026/04/16/what-we-do-and-dont-know-about-hypercar-bop-in-2026.html) preclude carrying earlier limits forward.
- F1 acceleration and braking use the upper and lower 5% tails of half-second speed changes. Slow speed uses the tenth percentile. Endurance uses trap speeds when available and class-relative sector shares as proxies. The setup model weights straight, corner, braking and acceleration changes by assumed time shares. Wing increases drag, fuel cost and corner grip. Suspension and pressure affect warm-up and wear. Brake balance affects braking and wear. Added ballast increases mass cost.
- Range uses the upper quartile of historical stop spacing shrunk toward the same event and class. Green burn estimates 96.7% tank use over this range, adjusted for drag. F1 starts from 96.5% of assumed usable fuel over race distance. Mass sensitivity scales with circuit distance and modeled vehicle mass. Observed pace drift only modifies wear within bounds because fuel and driver effects are confounded. Absolute tank masses, thermal curves, setup coefficients and consumption remain engineering assumptions unless explicitly sourced.

## Rules and limitations

F1 uses a fixed leader lap count, no refueling, one driver and two different dry compounds unless rain tires are used. Timed events finish when the leader crosses after expiry. Trailing cars finish on their next crossing. WEC defaults to sequential fuel and tire work, IMSA to concurrent work. Energy and physical fuel are separate resources replenished during the same stop. Service takes the longer of driver change and scheduled work plus repairs. Lane loss is charged separately. Energy represents a virtual stint allocation, not battery charge. Driver rotation uses a configurable rolling six-hour limit. The day/night cycle is a local-time approximation.

These are educational presets. They omit event-specific driver grading, minimum drive times, full caution and pit closure procedures, and scrutineering. Race duration, weather, driver limits, flow and crew service are editable. The two Road America exercises are synthetic snapshots. The GTP exercise uses 38 s green or 14 s caution lane loss before service. Adding 74.4 kg at 2.5 kg/s takes 29.76 s. Its caution setting gives 18% over four independent two-minute trigger slots. The isolated expected lane saving is 4.32 s. Actual strategies can span different windows.

## What was validated

Checks uses an early median to predict the final quarter of each sample. Stint and pit checks require four observations. Pace uses the previous archive split. The error is mean absolute deviation from the prediction, normalized by event median for pace.

| Metric | Later observations | Profiles meeting target | Target |
|---|---:|---:|---:|
| Pace | 39,097 | 126 / 484 | <1% |
| Stint length | 1,373 | 55 / 249 | <2 laps |
| Pit loss | 1,213 | 60 / 241 | <2 s |
| Fuel | Unavailable | Unknown | <3% |

Most historical baselines miss these goals. No measured fuel logs were available. The checks measure historical stability. They cannot establish the accuracy of setup effects or pit recommendations.

[Phase 5](MODEL5.md) replaces the following forecast method. The Phase 4 engineer ranks feasible candidates by mean finish time plus a median-lap penalty per lap behind the class leader across 12 paired simulated futures. The approximate 95% intervals use the paired standard error times 2.201. They exclude model uncertainty and selection effects. The four-lap comparison is an early versus delayed stop opportunity. It cannot guarantee a pass. Predicted rejoin uses current gaps and extrapolated crossing times. A forecast is conditional on the assumed field, traffic, weather and pit policies.
