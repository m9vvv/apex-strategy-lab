# Strategy Lab and Live Race models

The default presets use a single illustrative Formula ruleset, including at endurance circuits. Distance sets average speed. Lap times and consumption are entered directly per lap. Optional [historical profiles](SOURCES.md) set pace and map motion for a single-model field. All races remain simulations.

## Historical pace and map timing

The selected event median anchors the simulated pace at half the circuit preset’s starting fuel and eight completed laps on a medium. Subtract those two modeled penalties and round to 0.01 s to obtain an effective base. The reference stays fixed as the user changes fuel, severity or other assumptions. The resulting base is an estimate. Starting mass and actual tire state are unobserved in much of the archive. The F1 representative lap also supplies an editable rounded track temperature for dynamic sessions. Endurance profiles disable the two-compound requirement. Tire curves, stock, fuel burn, pit losses, flags, weather evolution and rival decisions still use the common educational model. Do not infer homologated endurance rules, real fuel capacity, refueling windows or measured degradation from these choices.

The map interpolates between engine crossings on a common session clock with grid offsets. A single, uncommitted next lap drives playback. Reaching the next leader crossing commits the same immutable step used by the pit wall. A trailing car can still be completing an earlier lap at that instant. Marker positions use the appropriate crossing interval. Ranking, flags and strategy decisions remain lap-based. Partial laps never add entries to Stats.

An F1 trace maps 120 equal distance intervals onto cumulative fractions of the sample lap. Each simulated lap scales that curve by its own on-track duration. Without a trace, local change of direction slows the car through bends. For endurance samples, rescale each estimated sector to the observed share of lap time. Displayed speed is distance times the local slope of that curve divided by simulated on-track time. It is an estimate, especially around traffic and cautions.

The schematic lane occupies the first 3.5% of a lap after the line. Add the modeled loss once and hold the car at the midpoint for service. The projection places a second marker one current pit loss behind the player and estimates position at unchanged gaps with rivals staying out. This quick comparison ignores later stops and future conditions. Use the pit wall for forecast comparisons.

## Lap accounting

For simulated lap n (one-based), fuel in kg and time in seconds,

```
endFuel(n) = startingFuel − n × burn
meanFuel(n) = endFuel(n) + burn / 2
pace = base + weight × meanFuel(n) + tirePenalty
lapTime = pace + (transit + service if pitting before this lap, otherwise 0)
raceTime = sum(lapTime)
```

Base is the empty-car reference before tire corrections. Weight is s/kg. Burn is constant kg/lap with uniform consumption within a lap. No reserve requirement, refueling, or separate pit burn. The 250 kg input ceiling is a modeling bound. Fuel below zero beyond 1e-8 kg rounding tolerance invalidates the entire plan before simulation. Finishing at exactly zero is allowed.

Transit is the additional lane time relative to staying on track, excluding stationary work. Service is a separate tire change. Every stop replaces tires. A pit after lap k adds both terms once to lap k+1. Warm-up belongs to tire pace. No start penalty beyond warm-up. The initial set also starts cold.

## Tires

Let a be the number of laps already run on the current set and d the circuit degradation multiplier. Evaluate at the start of each lap.

```
x = a × d
wear = x × wearRate
warm = warmCoefficient × (1 for a=0, 0.3 for a=1, otherwise 0)
tirePenalty = offset + linear × x + quadratic × x²
            + 0.006 × max(0, wear − 75)² + warm
conditionAfterLap = max(0, 100 − (a+1) × d × wearRate)
```

|Compound|Offset (s)|Linear (s/lap)|Quadratic (s/lap²)|Wear (% points/lap)|Warm (s)|
|---|---:|---:|---:|---:|---:|
|Soft|−0.90|0.051|0.00230|4.00|0.45|
|Medium|0|0.032|0.00098|42/18|0.85|
|Hard|0.45|0.022|0.00052|1.72|1.35|

The cliff coefficient is in seconds per squared percentage point above 75% wear. A set must stay strictly above zero condition through its final lap. The tire total can be negative due to the soft offset. Wear represents usable life. Temperature, fuel-dependent wear, pressure, traffic and driver behavior are outside this model.

## Search and comparison

For 3–150 laps, the automatic search tries one and two stops separately. For each legal compound sequence it enumerates every increasing combination of stop laps, leaving at least one lap per new set. The optional rule requires at least two distinct compounds. Every stint consumes one set of its compound. Manual plans may use zero to three stops.

For fixed stop count, baseline, integrated fuel mass and total pit cost are invariant. A prefix sum for each compound gives the tire cost of a stint in constant time. Exhausted stints cost infinity. The search minimizes total tire cost over all splits, then runs the winning candidate through the full model. Two-stop search is quadratic in lap count for fixed compounds. The small lab search runs synchronously. No randomness, seed or worker is needed for it. Live traffic and pace choices break this separability. The lab optimum is only a reference in Live Race.

Equivalent stint orders can tie. Within 1e-9 s the optimizer keeps the first minimizer encountered. The display compares unrounded times with a 1e-7 s tie tolerance and rounds for readability to tenths. A displayed +0.0 s can be a small nonzero gap. The screen shows the fastest of the evaluated plans only. No inference about risk, winning probability or position is possible.

## Catalunya snapshot

At defaults, 18 of 66 laps are complete, P6 on the original medium set. The input mass of 78 kg is fuel **remaining**. The first 18 laps count toward set age and allocation only. The first stint costs the prefix through its pit lap minus the prefix through lap 18. An immediate pit at 18 therefore has zero additional medium laps. The clock starts at lap 19. The three manual alternatives are M–H at 18, M–H at 27 and M–M–S at 24 and 48. Changing severity recalculates prior wear. In the lab, P6, 27°C air and 45°C track are context only. Live Race starts at the selected position. Temperatures remain descriptive. This exercise measures the free-air cost of switching early. Switch to Live Race to add generated rivals and traffic to the snapshot.

## Hand checks

- 10 green laps × 2.6 kg/lap = 26 kg. Starting at 26 kg gives first and last lap averages of 24.7 and 1.3 kg. The mean is 13 kg, so the total penalty is 10 × 13 × 0.032 = 4.16 s. There is no fuel for lap 11.
- A medium at age 10 with d = 1 adds 0.032 × 10 + 0.00098 × 100 = 0.418 s. After 18 laps, 18 × (42/18) = 42% worn, leaving 58%.
- 19.9 s transit + 2.5 s service = 22.4 s per stop, or 44.8 s for two. Increasing transit by 10 s costs a two-stop plan 10 s more relative to a one-stop plan.
- The default 66-lap baseline is 66 × 77.5 = 5,115 s. With 107 kg and burn 1.6 kg/lap the final fuel is 1.4 kg. Integrated mass costs 66 × (107 + 1.4)/2 × 0.032 = 114.4704 s in every plan.

## Shared lap model and Stats

Both views call the same lap integrator. Fuel and wear are evaluated from the state entering each lap. Changing pace affects future laps only. At balanced pace the fixed-burn equations above apply. For variable pace use the selected rate for the current lap and carry the ending mass forward.

|Mode|Driver adjustment (s)|Burn factor|Wear factor|
|---|---:|---:|---:|
|Balanced|0|1|1|
|Push|−0.45|1.06|1.16|
|Save fuel|+0.65|0.92|0.94|
|Preserve tires|+0.48|0.98|0.82|

- Burn = configured kg/lap × burn factor. Mean mass = entering mass − burn/2. The pit wall range is floor(remaining mass / current burn). Its projected finish balance assumes that pace continues. Stats uses balanced burn for a consistent reference across inspected laps.
- Warm-up uses actual laps on the set. For degradation and condition, replace age with the sum of wear factors on the set. The snapshot assumes balanced pace before the session. A change resets both counters. A tire with at most 1e-9 percentage points left is exhausted.
- Optional sector gains g1, g2, g3 are seconds saved on the final lap (each 0–1). The track contribution on absolute lap L of N is −(g1 + g2 + g3) × (L − 1)/(N − 1). It is identical across cars and counted in the base column. This approximates improving grip without sector timing or weather. A combined gain of 0.60 s over 66 laps saves 66 × 0.30 = 19.8 s per car. Stint order does not affect the saving.
- On-track seconds = base + track contribution + mean-mass cost + tire offset + degradation + warm-up + driver adjustment + traffic. Lap time adds service and transit if pitting. The traffic amount shown is already included in on-track pace. Stats lists wear in percentage points for that lap, and degradation in seconds at the start of that lap.
- Stats uses the selected prefix of the session for mean, minimum, accumulated fuel, pit and traffic totals. Average speed = 3,600 × circuit km / mean lap seconds including pit laps. No prior lap times or fuel consumption are inferred for a snapshot.

For the default Catalunya immediate stop, lap 19 on hard tires has 78 − 1.6 = 76.4 kg left, 98.28% condition and 77.5 + 77.2 × 0.032 + 0.45 + 1.35 + 22.4 = 104.1704 seconds. A pit lap is excluded from on-track battles in this model.

## Phase 2 field and traffic

Every car starts with the configured fuel and legal tire allocation. The first car has zero time offset. Each following car starts 0.38 s later on the grid or 1.15 s later in the Catalunya snapshot. The tower sorts by offset plus elapsed seconds at equal completed distance. Stats excludes the initial offset. Intervals subtract adjacent tower times. The leader gap subtracts the first car’s time.

Rivals sample the valid lab plans, then attempt a shift of −3 through +3 laps per stop. The complete shifted plan must pass lab validation, otherwise the original is retained. Rivals use balanced pace with a fixed driver adjustment in s/lap of 0.046 × (grid position − player start position) plus a uniform offset in [−0.34, 0.34). Plans are fixed once generated. Random draws are deterministic hashes of seed, lap, immutable car ID and purpose. Selecting another player reference from the same list leaves rival assignments unchanged.

Process non-pitting cars front to back. For opening gap G in seconds to the nearest non-pitting car ahead, difficulty D (0–1) and traffic multiplier I (0.5, 1 or 1.5), the dirty-air loss in seconds is

```
dirty = I × (0.22 + 0.32 × D) × max(0, 1 − G / 1.6)
advantage = ahead free pace − following free pace − dirty
pass probability = (1 − D) × (1 − exp(−max(0, advantage) / 0.55))
```

A pass requires catching the rival after dirty air, room ahead, no prior pass of that rival in this sweep and a successful seeded draw. A blocked follower crosses at least 0.03 s behind. A passer cannot jump the next car in the queue. Traffic equals the total nonnegative difference from the free crossing time, including dirty air and blocking once. Pitters cross at free time plus the pit loss, then merge by elapsed time. This permits multiple position changes through pit cycles. The model resolves one on-track pass per car per lap. It does not model lapping, blue flags, slipstream, sector-by-sector battles or physical track occupancy.

## Pit comparisons and limits

Fork the current state. Fit the same chosen tire now in one branch and after 1–10 additional laps in the other. Hold the player's pace fixed. Each branch simulates the whole field with matched draws and exactly one player stop. Stop three laps after the later of the delayed stop and the target’s next stop if it is within ten laps, capped at the finish. If the rival has no stop in that window, use the delayed stop plus three laps. A branch that cannot reach the endpoint is flagged.

Elapsed savings compare the player's own times. The rival margin is rival crossing time minus player crossing time. A positive margin means the player leads. The difference in these margins can differ from the player's own time saving because the rival also encounters traffic. The preview makes no claim of full-distance optimality or future feasibility. Keep checking fuel and tire life beyond the preview.

No lap can be completed on exhausted tires, without fuel or in violation of the final compound rule. The session reports retirement when no legal next lap is possible with the available sets and pace choices. The player can run out of resources through earlier decisions. There is no automatic corrective pit or pace change. Weather, race control incidents and endurance rules are outside Phase 2.

## Phase 3 · Dynamic Live Race

The dry lab and the unchecked dynamic option keep the preceding reference calculations. The enabled option uses the following extensions. They are synthetic sensitivity assumptions. The original dry offsets remain because a cold hard can be slower on its out-lap and become faster than a worn medium after warming up. A plan legal in the dry reference can require changes as conditions evolve.

### Tire and surface accounting

Each set has a target temperature in °C. Soft, medium, hard, intermediate and wet use 98, 100, 103, 78 and 66. The displayed operating band is ±4°C around the target. An already running snapshot starts at target. A new set starts 20°C below. Use the start temperature for the current lap cost, update temperature at the end, and reset accumulated heat damage on a tire change.

- Cold cost replaces the two-lap reference warm-up. Multiply the compound's warm coefficient by the square of the positive temperature deficit divided by 20°C. Reversible hot cost is 0.009 s times the square of degrees above the upper band edge. Permanent damage adds 0.002 s per squared degree above target + 7°C at lap end and stays on the set.
- End temperature travels 55% of the distance toward equilibrium. Start with target plus 0.42 times track °C above 35. Adjust by +8 for push, −5 for preserve or −3 for saving. Subtract 28 times (1 − control wear multiplier). For slicks subtract 16 × wetness. For intermediate and wet add 30 × dryness deficit, defined as the positive shortfall of wetness below 0.32 and 0.60 respectively.
- Multiply effective wear laps by the selected mode's wear factor, control wear factor, 1 + 0.0015 × (mean kg − 50), and 1 + 0.006 × (track °C − 35). For I/W multiply again by 1 + twice the dryness deficit. Physical tire age still advances by one. The degradation rate in Stats is the change in degradation from the preceding lap on the same set.
- I/W each have three sets. They count as distinct compounds under the optional two-compound rule. Intermediate coefficients in the dry table's order are 0.65, 0.033, 0.001, 2.65, 0.60. Full wet uses 1.25, 0.028, 0.0009, 2.25, 0.70.
- Surface cost at mean lap wetness w is 5w seconds plus 27w² for slicks, 20(w − 0.43)² for intermediates, or 17(1 − w)² for wets. Crossover compares a fresh medium, intermediate and wet by offset plus surface cost. It is a grip reference. The forecast also includes stops, age, temperature and traffic.
- Fuel-corrected pace is on-track time minus mean fuel mass cost. It retains the effects of weather, traffic, control and track evolution. The delta view groups driver, track, weather and control changes under Other.

### Forecast and drainage

One shower can occur with probability p. Onset is uniform over the inclusive lap range. If m of N onset slots remain and rain has not arrived, the remaining probability is (p × m/N) / (1 − p + p × m/N), or zero if no slots remain. The radar counts possible onsets overlapping each lap times the conditional probability per slot. Once rain arrives its configured duration and intensity are known. Radar percentages are correlated across laps.

Wetness is bounded to [0,1]. With normalized intensity i, configured drainage d and dry temperature T, the lap update adds 0.24i(1 − 0.46w) and removes d × (1 + 0.012(T − 35)) × (1 − 0.8i). Surface temperature is T − 8w. Costs use mean conditions over a lap. Rivals react to the last observed wetness, approximate remaining gain over at most eight laps and compare with the pit price. Low tire condition, a caution or exhausted stock can override plans. Tower pit plans remain the original references. An unfinishable rival retires.

### Race control

A signal sampled after each eligible green lap governs the next lap. A mixed event selects SC, VSC or FCY with equal probability. Events cannot overlap. Each lasts the configured number of laps. The chance of at least one event across n independent green opportunities is 1 − (1 − p)^n. Multiply by the mean possible lane saving for the isolated pit opportunity estimate. It assumes an immediate stop at the first signal. Service time is always paid in full.

| Flag | Fuel factor | Wear factor | Transit factor | Controlled time / base |
|---|---:|---:|---:|---:|
| SC | 0.55 | 0.42 | 0.42 | 1.56 |
| VSC | 0.69 | 0.62 | 0.62 | 1.36 |
| FCY | 0.61 | 0.50 | 0.51 | 1.47 |

Under a flag the common on-track lap time is the controlled multiple of baseline plus 5w. SC also subtracts the smaller of 55% of opening gap to the leader and 24% of base lap time. VSC and FCY preserve non-pitting gaps. No on-track passing is resolved on controlled laps. Control in Stats is the signed adjustment from ordinary free pace to that target. The first green lap after a caution adds 0.35 s. Caution periods affect burn, temperature and wear even though the speed target overrides pace.

### Decision windows

Dynamic previews compare 12 matched projections using stratified shower probability and separate fixed seed streams for future cautions and passing. Known car states and original plans are shared. No hidden future race seed is read for these forecasts. The short sample can miss rare events. A branch must complete all paths to rank. The default window is the longer of ten laps and the delay plus three, capped at the finish. Spa covers the remaining distance. Stay out makes no stop. Wait for wet takes the first observed crossover to I or W and makes no later stop. No reservation for stops after the window is charged. See [the statistical report](analysis/REPORT.md).

Spa is a 14-lap approximation at 142 s baseline and 2.6 kg/lap. Tire age begins at 18 and the relative counter runs through 32. Starting fuel is 34 kg. Rivals use saving pace. P4 starts 11 seconds behind P3 and four ahead of P5. The default shower chance is 60% over laps 7–9 from the snapshot, approximately 15–20 minutes. The configured window follows lap count rather than wall time.
