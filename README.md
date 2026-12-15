# Apex Strategy Lab

Compare dry-weather Formula race strategies on an iPad, phone or computer. Phase 1 runs entirely in your browser. All circuit profiles and performance coefficients are synthetic. This is an educational time model without real-world calibration.

## Publish from an iPad

1. Open [Pull requests](https://github.com/m9vvv/apex-strategy-lab/pulls) in Safari. Open the Phase 1 pull request and review **Files changed**. In **Conversation**, tap **Merge pull request** and **Confirm merge**. Skip this step if already merged.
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

## How it works

Each lap adds a baseline, average fuel mass times a coefficient, tire pace, warm-up and nonlinear degradation. After each pit visit, the next lap includes lane loss and stationary tire service once. The optimizer checks every legal compound sequence and split for each supported stop count. A race that exceeds fuel or tire limits cannot win.

Read [Model assumptions](MODEL_ASSUMPTIONS.md) for equations, units, reference examples and limits. The [roadmap](ROADMAP.md) lists future work. Only Phase 1 is implemented. There are no simulated opponents, real-time decisions, random events, refueling, weather or predictions of finishing position.

## Update the website

Ask Codex to work on a new branch and open a pull request against main. Ask for model tests and browser checks. Review the changes and test report in GitHub, then merge as above. Pages republishes main automatically. Check Actions and reload Safari after the deployment finishes.

For contributors, the root HTML and CSS use relative paths. Browser modules in js/app.js and js/ui render the interface, js/data supplies presets and js/engine contains the independent model. With Node.js 22 or newer, run `node --test` at the repository root. No dependencies are required. To preview, use any static HTTP server with JavaScript module support. Inter is bundled under the [SIL Open Font License](assets/OFL.txt).
