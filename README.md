# Apex Strategy Lab

## Model 5

Start with **Tutorial** in the header. It covers the simulation modes, tips for your first race and an explanation of the numbers.

Open **Engineer → GTD Pro rain → Strategy Analysis** for a worked decision. Compare 100–5,000 matched futures per strategy, inspect failures and time distributions, switch priorities and load a call. Download CSV or JSON to inspect individual runs.

[Methods and Phase 4 comparison](MODEL5.md) · [Historical data and limitations](SOURCES.md)

## Model 4

Open **Engineer** for vehicle setup, timed endurance racing, strategy forecasts and historical checks. [Read the guide and limits](MODEL4.md). The earlier lab and Live Race remain available for comparison.

For **4.2 multiclass**, choose an endurance series in Engineer. Select Spa for WEC or Road America and Daytona for IMSA. Set your starting position within your class and enter counts for up to 24 cars. The Timing filter controls the map too. Turn off Multiclass race to race your own class alone.

Compare race strategies in dry and changing conditions on an iPad, phone or computer. The lab and Live Race run entirely in your browser. Defaults are illustrative. You can apply race pace and sector timing from a specific car, event and season. Tire, fuel and strategy behavior remains simulated.

## Models 3.1 and 3.2

1. In **Strategy Lab → Choose car & season**, pick a circuit, class, season and model. Try Spa for WEC Hypercar or LMGT3, Daytona and Road America for IMSA, or Barcelona for F1. Inspect the source and observed range before applying. The latest available season is listed first. **Use preset** restores the original base and rule.
2. Start **Live Race → Track map**. Play at 1–30× or step by sector, lap or event. The strip lists drivers by last crossing order. Select one to inspect, filter the field, toggle turn numbers and tags, or color by tire and speed. Zoom with +/− and drag to pan. **Expand** fills the browser. **Fit** resets the view.
3. After lap one, select **Next lap** to queue a stop on the map. Press Play or step to execute it. Changing the call rewinds the uncommitted lap. Switching tabs pauses playback. The pit wall can still choose a different action. Dashboard and telemetry reflect completed laps.
4. Use **Save setup** to retain your selection. Changing circuit, custom name, length or baseline detaches the historical reference. Start **New race** to use changed lab settings in an existing session.

[Data sources, season coverage and pace checks](SOURCES.md) · [Model assumptions](MODEL_ASSUMPTIONS.md)

[Read the Phase 3 decision report](analysis/REPORT.md) · [Inspect individual seeds after deployment](https://m9vvv.github.io/apex-strategy-lab/analysis/)

## Try Phase 3

- For changing conditions, choose **Live Race → Weather & race control**. Set shower chance, arrival range (laps from session start), duration, intensity, drainage, initial wetness, surface temperature and caution settings. Alternatively, turn off dynamic conditions to replay the earlier dry model. The pre-race optimizer remains a fixed-condition reference.
- **Rain radar** shows the conditional chance of rain on each upcoming lap. The green or yellow banner describes the next lap's race control. Track and tire readings reflect the latest completed lap. Watch for crossover warnings. The I and W options fit intermediates and full wets.
- **Pit now or extend?** compares 12 forecast paths per action. Staying out for the whole window can postpone a stop beyond the preview. Read the separate one-stop comparison to isolate pit timing. You still make the actual pit call. A forecast can miss.
- **Scenarios → Start Spa exercise** loads P4 with 34 kg of fuel and a possible shower. The last 34 minutes are represented by 14 laps. Lap numbers start after 18 laps on this set. Use Save fuel and inspect the tire crossover. Restart repeats that same field. New race returns to the current lab setup.
- In **Telemetry**, use Fuel-corrected to remove the mass effect. In dynamic mode you can also see temperature and wetness history. Compounds shows ideal tire costs against wetness. In **Stats**, inspect the previous-lap changes in seconds and the degradation rate. A quicker lap can still use tire life.
- Tap **Phase 3 · Decision report** at the bottom to open the interactive report in a separate tab. It includes the underlying CSV. The full written report explains hit rates and why a high score can hide frequent ties.

## Publish from an iPad

1. Open [Pull requests](https://github.com/m9vvv/apex-strategy-lab/pulls) in Safari. Open the update pull request and review **Files changed**. In **Conversation**, tap **Merge pull request** and **Confirm merge**. Skip this step if already merged.
2. Open [Settings → Pages](https://github.com/m9vvv/apex-strategy-lab/settings/pages). In a narrow window, try the repository’s **…** menu or Safari’s **Request Desktop Website**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**. Select **main** and **/ (root)**. Tap **Save**.
4. Wait for **pages build and deployment** to turn green under [Actions](https://github.com/m9vvv/apex-strategy-lab/actions). It can take several minutes. Open [Apex Strategy Lab](https://m9vvv.github.io/apex-strategy-lab/). If you see a 404, check the workflow and confirm that index.html is at the top level of main.

No terminal, package installation, API key or backend is required. Use the published URL in a current browser with JavaScript enabled. Opening the HTML file directly from Files may block JavaScript modules.

## Try a strategy

- Start with Barcelona-Catalunya. The dashboard runs a 66-lap race on first load. Selecting another circuit loads its defaults and replaces current manual plans. Save your work first.
- Adjust distance, baseline seconds, starting fuel, consumption, pit loss, tire service or degradation. **Advanced settings** controls fuel mass sensitivity, available sets (including the starting set), and the two-compound requirement.
- Tap **Run simulation**. If you lack fuel, increase the starting mass or reduce distance or burn. The results reflect the last valid run. **Reset** restores defaults for the current scenario and circuit.
- Compare the quickest legal **1-stop** and **2-stop** with manual plans. **Fastest** ranks displayed valid plans. Gap is seconds behind that time. An unavailable plan has an explanation instead of a time.
- Use the pencil to edit or remove a plan, or **Add strategy** to build your own. Up to four manual plans can each have zero through three stops. Changing stop count redistributes pit laps. Select compounds and enter the last lap before each change. For instance, L24 means the next set starts on lap 25. A zero-stop plan requires disabling the two-compound rule. Editing a strategy or saving a setup also applies current settings.
- In **Telemetry**, tap or drag to inspect a lap, or use the arrow keys. Tap a legend label to isolate lines by hiding others. At least one stays visible. The lap chart initially excludes pit loss to reveal smaller differences. **Race time** always includes stops. All fuel traces coincide because consumption is fixed. Scroll the breakdown sideways on narrow screens.
- Try increasing pit lane loss from 19.9 to 60 seconds. Compare which stop count wins before and after. A second tire change must now save another 40.1 seconds on track to cover the increase.
- **Scenarios → Load Catalunya scenario** starts after lap 18. Compare pitting now, extending and a two-stop plan over the remaining 48 laps. Use **Scenarios → Load full race** to start over.
- **Save setup** stores named settings and manual strategies. **Saved setups** reloads or deletes them. Saves are local to this device, browser and site. Private browsing, clearing site data or changing hosts may lose them. Reloading the page starts the default race until you select a save.

## Live Race

1. Pick a circuit and settings in Strategy Lab. For a close mid-race decision, choose **Scenarios → Load Catalunya scenario**.
2. Tap **Live Race**. Select a reference plan, field size (2–24 cars), starting position, traffic, passing difficulty and seed. Tap **Start race**. If you already have a session, tap **New race** to apply the current lab setup. Switching views alone preserves your session.
3. **Pit wall** shows completed laps, position, the gap ahead, last lap, fuel range, tire condition and the timing tower. The highlighted row is your car. Gap is to the leader, interval to the car immediately ahead. Swipe the tower sideways on a small screen to see pit plans. The race log records pit visits, position changes and warnings.
4. Select **Balanced**, **Push**, **Save fuel** or **Preserve tires**. The hint shows the projected fuel balance if you keep this pace. A negative value signals a shortfall. Choosing a mode never changes laps already completed.
5. **+1 lap** stays out. **Advance** runs the entered number on the same set, pausing at a reference stop or the wear cliff. **Next event** also stops at a position change, rival stop or new fuel deficit. Your reference plan provides reminders only. **Pit now** fits the selected set and immediately runs one lap. The original set counts toward the allocation.
6. Try **Pit now or extend?** after at least one lap. Choose a specific rival and delay. The undercut is an earlier stop to gain on fresh tires. The overcut is a later stop to gain by staying out. Check the projected position and gap alongside elapsed time. The preview never advances the race and covers a short window only.
7. **Restart** replays the same field. Repeating decisions with the same settings, valid lab plan list and seed reproduces the race. Live progress is in memory and clears on reload. Save setup retains lab settings and manual plans, not a live checkpoint.

## Stats and Telemetry

Both the lab and Live Race have a **Stats** tab beside **Telemetry**. Select a strategy in the lab. In Live Race complete a lap first. Use the slider or −/+ buttons to inspect a lap. Read timing, fuel, physical tire life, degradation in seconds and the terms that add up to the lap time. Summary values include only laps through the selected lap. Stats uses balanced pace to project fuel reserve, while the pit wall uses the selected pace.

Under **Advanced settings** you can name a custom circuit based on a preset, set lap length for average speed, and enter final-lap grip gains for three sectors. Save the setup to reopen the profile. Gains default to zero.

## How it works

In the dry lab each lap adds a baseline, average fuel mass times a coefficient, tire pace, warm-up and nonlinear degradation. After each pit visit, the next lap includes lane loss and stationary tire service once. The optimizer checks every legal compound sequence and split for each supported stop count. A race that exceeds fuel or tire limits cannot win.

Read [Model assumptions](MODEL_ASSUMPTIONS.md) for equations, units, reference examples and limits. The [roadmap](ROADMAP.md) lists future work. The original lab remains single-class and lap-based. Engineer adds timed finishes and refueling.

## Update the website

Ask Codex to work on a new branch and open a pull request against main. Ask for model tests and browser checks. Review the changes and test report in GitHub, then merge as above. Pages republishes main automatically. Check Actions and reload Safari after the deployment finishes.

For contributors, the root HTML and CSS use relative paths. Browser modules in js/app.js and js/ui render the interface, js/data supplies presets and js/engine contains the independent model. With Node.js 22 or newer, run `node --test` at the repository root. No dependencies are required. To preview, use any static HTTP server with JavaScript module support. Inter is bundled under the [SIL Open Font License](assets/OFL.txt).
