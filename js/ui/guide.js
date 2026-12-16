const pages = [
  [
    "Start here",
    `<h3>What should I do on the next lap?</h3>
 <p>Apex Strategy Lab lets you make the calls from the pit wall. Try different tires, fuel loads and pit windows, then see how traffic and weather can change the outcome. All cars on the map are simulated.</p>
 <p><b>Strategy Lab</b> compares plans in clean air. <b>Live Race</b> puts you in charge lap by lap. <b>Engineer</b> adds car setup, timed races and multiclass fields. Its <b>Strategy Analysis</b> tab tests each call in many possible futures.</p>
 <div class="e-accent"><b>First exercise · two minutes</b><ol><li>Open Scenarios and load Catalunya.</li><li>In Strategy Lab compare stopping now against extending. Look at total time, then open Stats and inspect fuel and degradation.</li><li>Start a Live Race with that setup. Check where a stop puts you relative to a rival. Would you still pit?</li></ol></div>
 <p>Use the menu above to jump straight to any topic. Closing this guide keeps your race unchanged.</p>`,
  ],
  [
    "Strategy Lab",
    `<h3>Find the quickest dry plan</h3>
 <p>Pick a circuit first. This resets the plans. Choose car & season loads timing from one event. The preset uses illustrative numbers. Base pace assumes an empty tank. Fuel adds weight, and sector grip gains make later laps quicker.</p>
 <p>Use Add strategy or the pencil to set the tire order and the last lap of each stint. A stint is a stretch between stops. A stop after L20 adds pit loss and warm-up to lap 21.</p>
 <p>Optimization checks legal one- and two-stop splits. Compare total seconds, including stops. A gap of +3.2 s means that plan takes 3.2 s longer than the quickest displayed plan. Equal times can tie.</p>
 <p>Save setup stores your lab configuration in this browser. Saved setups lets you reopen it. Race progress clears on reload.</p>`,
  ],
  [
    "Telemetry & Stats",
    `<h3>Why are worn tires still fast?</h3>
 <p><b>Lap time</b> includes any pit loss in Stats. The chart lets you toggle it. On-track pace excludes the stop. Elapsed time adds all completed laps. Select a legend item or inspect a lap with touch or arrow keys.</p>
 <p><b>Fuel</b> is in kilograms. Burn is kg per lap. Finish reserve estimates what is left at the line. A negative value means you need to save or refuel where allowed. Fuel-corrected pace removes the weight penalty. Traffic and weather remain.</p>
 <p><b>Life</b> is usable tire condition. Wear is how much you spent. Degradation and cold loss are seconds added by aging and warm-up. In the Lab wear gets much more expensive past 75%.</p>
 <div class="e-accent">If wear costs 0.4 s and a lighter tank saves 0.4 s, the lap looks unchanged. Compare fuel-corrected laps in similar conditions. Fresh hards can beat worn mediums.</div>
 <p>S, M and H are soft, medium and hard dry tires. I and W mean intermediate and wet. Endurance cars use slicks or wets here.</p>`,
  ],
  [
    "Live Race & scenarios",
    `<h3>Race against other cars</h3>
 <p>Use New race to apply current lab settings. The seed repeats the same random inputs. Turn on dynamic conditions for showers and cautions. Advance stays out. Pit now changes tires and runs a lap. You control your stops. Push trades more fuel and wear for pace.</p>
 <p><b>P3</b> means third. Gap measures time behind the leader. Interval is separation from the car ahead. Track map follows simulated progress, while Stats covers completed laps.</p>
 <p>An <b>undercut</b> means pitting before your rival to gain time on fresh tires. An <b>overcut</b> means staying out longer. Pit now or extend compares one stop each through a shared window. A positive rival gain favors stopping early. The short Live Race preview samples 12 paths and hides calls that fail. For full-race probabilities, use Engineer.</p>
 <p>Try Catalunya for an undercut or Spa for a 14-lap rain exercise. Wetness describes the surface. Rain chance describes uncertainty. SC, VSC and FCY mean safety car, virtual safety car and full-course yellow. Reduced speed can make a stop cheaper.</p>`,
  ],
  [
    "Engineer & multiclass",
    `<h3>Manage a car and its crew</h3>
 <p>Select the series, circuit, season and model. Tune the setup, inspect historical checks and open Track & weather to set rain and caution rates. Zero turns each risk off. Engineer has its own race state.</p>
 <p>Formula 1 uses a lap target, no refueling and two dry compounds unless you use rain tires. WEC and IMSA run to a clock. When the leader crosses after time expires, others finish at their next crossing. Class rank counts only your category. Overall includes everyone.</p>
 <p>Fuel is in kg, flow in kg/s and stint energy in megajoules (MJ). Your range ends at the first binding limit. Driver time tracks minutes in a rolling six-hour window. Pit loss adds lane transit and stopped time. Overlapping service lets work happen at once.</p>
 <p>Adaptive reacts to range, weather, wear and driver limits. Manual calls override the loaded plan. Try GTP fuel challenge for a short fill versus a full tank, or GTD Pro rain to time a tire change.</p>`,
  ],
  [
    "Strategy Analysis",
    `<h3>Test a decision many times</h3>
 <p>In Engineer, start a race and open Strategy Analysis. Quick runs 100 futures per plan automatically. Standard uses 500, Detailed 1,000 and Engineering 5,000. Larger samples reduce random noise and take longer. Reuse the same race state and forecast seed to repeat a comparison.</p>
 <p>Each strategy gets matched weather, caution and performance draws. <b>Extend 3</b> waits three laps before a stop. <b>Target</b> spaces stops across the race, with actual service affected by limits. <b>Double stint</b> aims to reuse tires across two fuel runs. <b>Caution window</b> can bring a stop forward under yellow.</p>
 <p>Choose fastest adjusted time, best mean class place, lowest downside (95th percentile time), win frequency or expected points. Points use 25/18/15/12/10/8/6/4/2/1 for the top ten in class as a practice scale.</p>
 <div class="e-accent">Example · A plan saves 2 s in eight of ten futures and loses 12 s in two. It is quicker 80% of the time, yet loses 0.8 s on average. Switch priorities and see which plan leads.</div>
 <p>Use plan loads the call on the pit wall. Check it before advancing. CSV gives individual trials. JSON also includes the start state and summaries.</p>`,
  ],
  [
    "Reading probabilities",
    `<h3>What do the numbers mean?</h3>
 <p><b>Expected</b> means average. P2.4 is an average position. Win means first in class. Podium means top three. Gain and lose compare with your current class rank. DNF means did not finish. Fuel DNF counts fuel failures only. Failed runs earn zero points. Only plans with zero observed failures get a recommendation.</p>
 <p><b>Finish</b> measures the race clock in seconds. For fair time comparisons, adjusted time adds one reference lap per lap short of a common distance, or subtracts one per extra lap. Check actual laps and rank as well.</p>
 <p><b>Gap ± 95% CI</b> compares mean adjusted times on paired finishes. +2 ± 3 s spans −1 to +5 s, so the apparent lead is uncertain. This interval estimates sampling noise for a fixed pair. Selecting the winner among many plans can exaggerate its advantage.</p>
 <p><b>SD</b> is standard deviation. Larger means more spread. The median is the middle result. P05 to P95 covers the middle 90% of outcomes. The shaded bands show this range at each progress point. Tire resets can widen them. A win interval describes uncertainty in the estimated frequency.</p>
 <p>Historical error measures how far later observations were from an earlier median. A dash means insufficient data. Estimated fuel, weather, setup and tire effects add uncertainty beyond the simulation intervals.</p>`,
  ],
];
export function guide(show, index = 0) {
  const el = (id) => document.getElementById(id);
  show("Apex tutorial", '<div id="lesson"></div>');
  function step(i) {
    el("lesson").innerHTML =
      `<label>Chapter ${i + 1} of ${pages.length}<select id="chapter">${pages.map(([name], k) => `<option value="${k}" ${k === i ? "selected" : ""}>${name}</option>`).join("")}</select></label>
   ${pages[i][1]}<div class="actions"><button id="previousLesson" ${i === 0 ? "disabled" : ""}>Back</button><button class="primary" id="nextLesson">${i === pages.length - 1 ? "Done" : "Next →"}</button></div>`;
    el("chapter").onchange = (e) => step(+e.target.value);
    el("previousLesson").onclick = () => step(i - 1);
    el("nextLesson").onclick = () =>
      i === pages.length - 1 ? el("modal").close() : step(i + 1);
    el("modal").scrollTop = 0;
    el("chapter").focus({ preventScroll: true });
  }
  step(index);
}
