# Race timing and circuit sources

The December 2026 snapshot contains 151,289 retained laps from 36 races. Each of the 487 choices represents one car model in one class at one event. Multiple entries of the same model can contribute. The app shows their race numbers, the session date, the median, the 10th and 90th percentiles, the representative lap and a link to its timing source. Use [sessions.js](js/data/sessions.js) for the event file paths and [profiles.js](js/data/profiles.js) for the derived samples. Both are bundled for offline calculation.

| Series | Circuits | Seasons | Profiles | Retained laps |
| --- | --- | --- | ---: | ---: |
| Formula 1 | Barcelona, Spa, Monza, Silverstone, Suzuka | 2022–26 | 234 | 17,638 |
| WEC LMP2 | Spa, Monza | 2023 | 2 | 2,435 |
| IMSA LMP2 | Daytona, Road America | 2023–26 | 10 | 23,744 |
| WEC Hypercar | Spa, Monza | 2023–26 | 39 | 8,459 |
| WEC LMGT3 | Spa | 2024–26 | 27 | 4,647 |
| IMSA GTP | Daytona, Road America | 2023–26 | 36 | 24,741 |
| IMSA GTD | Daytona, Road America | 2023–26 | 75 | 43,065 |
| IMSA GTD PRO | Daytona, Road America | 2023–26 | 64 | 26,560 |

## Matching and exclusions

- Formula 1 uses the 2022–25 ground-effect period and a separate 2026 ruleset. The 2021 season predates that period. Barcelona starts in 2023 with the chicane removed. Suzuka 2022 yielded no qualifying dry sample. Chassis names come from that season’s constructor entry. The trace comes from the same event, driver and lap. Midseason parts and setup changes are unknown.
- WEC Monza is the 2023 race only. WEC Spa uses the final six-hour file. For IMSA use the final race file or the 24-hour Daytona and six-hour Road America classifications when available. Matching requires the same race, class and exact number string including leading zeros. Use the vehicle name as recorded. Keep even mechanically related WEC and IMSA cars separate. BoP, driver mix, setup, traffic and tire condition are embedded in the observed times. GTE is excluded. Mount Panorama has a circuit layout and illustrative pace only.
- Require lap three or later, positive sectors and a sector sum within 0.05 s of lap time. F1 also requires green track status, accurate timing, dry compound, no indicated rain, no deletion and no pit in or out. Endurance requires green at the finish line and excludes marked pit crossings, pit times and the following lap. A green crossing does not establish green conditions for the entire lap. Surface state is unknown. Endurance weather is excluded because units and coverage vary.
- Within each event, class and car, retain laps strictly within 5% of the initial median and require at least eight. Use the median of the retained set for pace. Use its middle lap in time order by duration (upper middle for an even count) for sector times and motion. This favors representative pace, excludes many incidents and can understate full-race variability.

## How stable was pace within a race?

For 484 profiles, fit a second median on the first 75% of eligible laps ordered by session time, rounding the training count down. Apply the 5% filter to that training subset only and require eight remaining laps. Compare the resulting constant with every eligible lap in the last quarter, including slow outliers. Three profiles lacked enough training laps. The 39,097 comparison laps overlap the source races used by the app. Profile eligibility uses the full event. These are descriptive within-race checks, with each comparison lap weighted equally.

| Class | Later laps | Mean absolute error (s) | Median absolute error (s) |
| --- | ---: | ---: | ---: |
| Formula 1 | 4,502 | 1.303 | 1.288 |
| LMP2 | 6,802 | 2.960 | 1.067 |
| Hypercar | 2,233 | 3.105 | 0.780 |
| LMGT3 | 1,240 | 4.432 | 1.650 |
| GTP | 6,370 | 4.004 | 0.812 |
| GTD | 11,103 | 2.865 | 0.622 |
| GTD PRO | 6,847 | 2.890 | 0.508 |

For example, half the GTP errors were at most 0.812 s, while a tail of large errors raised the mean to 4.004 s. Changes in fuel load, track state and traffic can all move pace during a race. This check measures how well an early median carries forward within that event. It cannot validate counterfactual pit calls, predict a new season or isolate tire wear. The earlier Phase 3 decision report remains a separate simulator experiment.

## Sources and attribution

- TracingInsights race timing, telemetry and corner files from [2022](https://github.com/TracingInsights/2022), [2023](https://github.com/TracingInsights/2023), [2024](https://github.com/TracingInsights/2024), [2025](https://github.com/TracingInsights/2025) and [2026](https://github.com/TracingInsights/2026). Revision hashes are in [history.js](js/engine/history.js). Derived by filtering, aggregating and resampling. License copies for [2022–23](assets/licenses/TracingInsights-2022-23.txt), [2024](assets/licenses/TracingInsights-2024.txt) and [2025–26](assets/licenses/Apache-2.0.txt).
- [F1DB contributors](https://github.com/f1db/f1db/tree/93ccdefe40fa5e77d3579d5a1f5535a5dbf080e2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Joined season entrants to chassis names and adapted constructor labels.
- [MotorsportDB by tobi](https://github.com/tobi/imsa_data/tree/1d7cee75654db2e22d7abf46fbb66ddfb1ae7439), MIT as stated in its README. Derived statistics from the Al Kamel lap and classification tables mirrored there. Replace the final `-laps.csv` in a link with `-results.csv` for the matching classification.
- [GameDev Toolkit circuit data](https://github.com/GameDev-Toolkit/global-motorsport-circuits-json/tree/397421009b3c14cb9cc54276cb527bca62c018d8), [Apache 2.0](assets/licenses/Apache-2.0.txt). Daytona road course, Road America and Mount Panorama use rotated, resampled outlines with estimated turns. Other outlines use the 2025 TracingInsights corner files, whose underlying layout captures date from 2021 to 2025. Layouts represent the route, with small reprofiling and resurfacing changes unresolved. A layout capture date supplies geometry only. Timing always comes from the selected event.

## Rebuild the snapshot

The app requires no Python or network services. For a maintainer refresh, use a clean working directory outside the app with local checkouts of F1DB, MotorsportDB and the circuit data named `f1db`, `imsarepo` and `maps` at the commits linked above. Run `python /path/to/apex-strategy-lab/tools/history.py` there with Python 3.12 and NumPy 2.3.5. The script fetches missing F1 timing, corner and trace files at pinned revisions, caches them in that directory, prints the comparison metrics and writes the three derived modules in the app. Start with an empty cache after changing revisions. Review source coverage and update snapshot checks before publishing. Run `npm test` in the app to check identities, timing and circuit continuity.

## Phase 5 calibration and holdouts

Run `python /path/to/apex-strategy-lab/tools/calibrate.py` in the same cached directory after building the profiles and stints. This produces `js/data/calibration.js` and prints the historical checks reported in [Model 5](MODEL5.md). The car key contains circuit, date, series, category and model. The sample arrays hold 4,953 green-stop losses in seconds and 5,362 within-stint lap-time slopes in seconds per lap, derived with the same screens as `tools/stints.py`.

To estimate close traffic, the script finds a different class crossing less than or equal to 1.5 seconds ahead at the previous line crossing. It compares the following lap with the average of the same car's adjacent laps, requiring three green, non-pit laps within 5% of its event median. The table stores the count and median difference across 43,285 such observations. Proximity is a weak proxy for passing. An encounter anywhere else on the circuit can be missed.

For circuit caution rates only, six earlier races add 85,271 timing records from the pinned MotorsportDB checkout. They cover IMSA Daytona and Road America in 2021 and 2022, plus WEC Spa and Monza in 2022. The 2021 WEC files lack the required flag readings. Earlier seasons supply no car performance samples to a later car.

The circuit table stores the number of earlier same-series events, approximate caution episodes and two-minute exposure slots per session index. F1 uses status codes containing 4, 6 or 7. Endurance uses FCY, SF and SC line flags. Gaps over 180 seconds between affected observations start a new episode. This can merge nearby interventions, split long ones and miss short local events. The approximate starting probability is episodes divided by observed two-minute slots across earlier events. The setup offers this rate explicitly and leaves the user's selected rate in control.
