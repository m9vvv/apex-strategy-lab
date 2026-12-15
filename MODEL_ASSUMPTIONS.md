# Phase 1 model

All parameters are illustrative. These calculations have been checked for internal consistency. There is no measured telemetry or validation against real race results. Track drawings are schematic. Presets use a single synthetic dry Formula ruleset even at endurance circuits. Distances in km are descriptive. Lap times and consumption are entered directly per lap.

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

For fixed stop count, baseline, integrated fuel mass and total pit cost are invariant. A prefix sum for each compound gives the tire cost of a stint in constant time. Exhausted stints cost infinity. The search minimizes total tire cost over all splits, then runs the winning candidate through the full model. Two-stop search is quadratic in lap count for fixed compounds. The small search runs synchronously. No randomness, seed or worker is needed. Future traffic, fuel changes or weather would break this separability and require a different search.

Equivalent stint orders can tie. Within 1e-9 s the optimizer keeps the first minimizer encountered. The display compares unrounded times with a 1e-7 s tie tolerance and rounds for readability to tenths. A displayed +0.0 s can be a small nonzero gap. The screen shows the fastest of the evaluated plans only. No inference about risk, winning probability or position is possible.

## Catalunya snapshot

At defaults, 18 of 66 laps are complete, P6 on the original medium set. The input mass of 78 kg is fuel **remaining**. The first 18 laps count toward set age and allocation only. The first stint costs the prefix through its pit lap minus the prefix through lap 18. An immediate pit at 18 therefore has zero additional medium laps. The clock starts at lap 19. The three manual alternatives are M–H at 18, M–H at 27 and M–M–S at 24 and 48. Changing severity recalculates prior wear. P6, 27°C air and 45°C track are context only. This exercise measures the free-air cost of switching early. An actual undercut depends on rivals and traffic in Phase 2.

## Hand checks

- 10 green laps × 2.6 kg/lap = 26 kg. Starting at 26 kg gives first and last lap averages of 24.7 and 1.3 kg. The mean is 13 kg, so the total penalty is 10 × 13 × 0.032 = 4.16 s. There is no fuel for lap 11.
- A medium at age 10 with d = 1 adds 0.032 × 10 + 0.00098 × 100 = 0.418 s. After 18 laps, 18 × (42/18) = 42% worn, leaving 58%.
- 19.9 s transit + 2.5 s service = 22.4 s per stop, or 44.8 s for two. Increasing transit by 10 s costs a two-stop plan 10 s more relative to a one-stop plan.
- The default 66-lap baseline is 66 × 77.5 = 5,115 s. With 107 kg and burn 1.6 kg/lap the final fuel is 1.4 kg. Integrated mass costs 66 × (107 + 1.4)/2 × 0.032 = 114.4704 s in every plan.
