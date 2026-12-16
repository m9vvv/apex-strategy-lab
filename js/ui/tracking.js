import {
  motion,
  locate,
  point,
  lane,
  pitEnd,
  rejoin,
} from "../engine/tracking.js";
import { reference } from "../engine/history.js";
import { nextPit, player, retirement, step } from "../engine/live.js";
import { clock } from "./charts.js";

const $ = (id) => document.getElementById(id);
const colors = ["#45def9", "#ba9aff", "#ffac63"];
const rubber = {
  S: "#ff6878",
  M: "#ffdf71",
  H: "#e7eefb",
  I: "#67d489",
  W: "#528aff",
};
const mark = (p) => `translate(${p.join(" ")})`;
const checks = [
  ["numbers", "Turns"],
  ["names", "Driver tags"],
  ["splits", "Sectors"],
  ["pits", "Pit lane"],
  ["ghost", "Pit projection"],
];
function panel() {
  return `<div class="transport"><button id="play" class="primary">▶︎ Play</button>
 <select id="rate" aria-label="Playback speed">${[1, 2, 5, 10, 15, 30].map((n) => `<option value="${n}" ${n === 5 ? "selected" : ""}>${n}×</option>`).join("")}</select>
 <button id="sector">Next sector</button><button id="skip">Lap +1</button><button id="seek">Next event</button>
 <span id="timecode"></span></div>
 <div class="viewport">
 <div id="stage">
 <svg id="course" viewBox="0 0 1000 540" aria-label="Simulated field positions">
 <g id="world"><g id="route"></g><g id="markers"></g></g></svg>
 <div class="tools"><button id="minus" aria-label="Zoom out">−</button><button id="plus" aria-label="Zoom in">+</button><button id="fit">Fit</button><button id="expand">Expand</button></div>
 <div id="key"></div><span id="emptyField" hidden>No cars match this filter</span></div>
 <aside>
 <div class="pair"><label>Show<select id="field"><option>All cars</option><option>You only</option><option>Focus only</option><option>Within 3 s</option><option>Top 5</option><option>In pits</option></select></label>
 <label>Color by<select id="colorBy"><option>Driver</option><option>Tire</option><option>Speed</option></select></label></div>
 <label>Focus driver<select id="focus"></select></label>
 <div id="inspect"></div>
 <div class="toggles">${checks.map(([id, label]) => `<label class="check"><input type="checkbox" id="${id}" ${["ghost"].includes(id) ? "" : "checked"}>${label}</label>`).join("")}</div>
 <div id="projection"></div>
 <label>Next lap<select id="mapPit"></select></label>
 <button id="call">Open pit wall →</button>
 </aside></div>
 <div id="order" aria-label="Focus by last crossing order"></div>
 <div id="mapStatus" role="status"></div><div id="method" class="caption"></div>`;
}
export function route(m) {
  const { points, turns, cuts } = m;
  const paths = [0, ...cuts, 1].map((d) => Math.round(d * points.length));
  const loop = [...points, points[0]];
  const pit = Array.from({ length: 31 }, (_, i) =>
    lane(points, (i / 30) * pitEnd),
  );
  const start = points[0],
    angle =
      (Math.atan2(points[3][1] - start[1], points[3][0] - start[0]) * 180) /
      Math.PI;
  // Offset turn numbers from the track and from nearby turns.
  const used = [];
  const labels = turns.map((turn, i) => {
    const p = point(points, turn / 1000);
    let best = -1,
      q;
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 8,
        r = j < 16 ? 32 : 46;
      const x = p[0] + r * Math.cos(a),
        y = p[1] + r * Math.sin(a);
      const score =
        Math.min(
          ...points
            .filter((_, i) => i % 3 === 0)
            .map(([u, v]) => Math.hypot(x - u, y - v)),
          ...used.map(([u, v]) => Math.hypot(x - u, y - v) - 12),
        ) -
        (r - 32) * 0.7;
      if (score > best) {
        best = score;
        q = [x, y];
      }
    }
    used.push(q);
    return `<path d="M${p}L${q}" stroke="#778598"/><g transform="${mark(q)}"><circle r="13" fill="#172431" stroke="#526479"/><text y="5">${i + 1}</text></g>`;
  });
  return `<path d="M${loop.join("L")}" class="asphalt"/>
 <g id="bands">${colors.map((c, i) => `<path d="M${loop.slice(paths[i], paths[i + 1] + 1).join("L")}" fill="none" stroke="${c}" stroke-width="6" stroke-linejoin="round"/>`).join("")}</g>
 <path id="pitPath" d="M${pit.join("L")}" fill="none" stroke="#a8b9ce" stroke-dasharray="5 3" stroke-width="4"/>
 <g transform="${mark(start)} rotate(${angle})"><path d="M0 -15V15 M10 -7L18 0L10 7" fill="none" stroke="#fff" stroke-width="4"/></g>
 <g id="turnLabels">${labels.join("")}</g>
 <g id="echo"><circle r="14" stroke="#f7c763" stroke-dasharray="5 3" stroke-width="3" fill="#f7c76330"/><text y="-20">PIT</text></g>`;
}
// Keep timing dots on the racing line. Fan out optional tags in traffic.
function tag(el, [x, y], scale, labels) {
  const label = el.lastElementChild;
  for (let n = 0; n < 100; n++) {
    const dx = [0, 1, -1, 2, -2][n % 5] * 50,
      dy = (n % 10 < 5 ? -1 : 1) * (24 + Math.floor(n / 10) * 25);
    const a = x + dx * scale,
      b = y + dy * scale;
    if (
      a < 22 ||
      a > 978 ||
      b < 15 ||
      b > 528 ||
      labels.some(
        ([u, v]) =>
          Math.abs(u - a) < 48 * scale && Math.abs(v - b) < 23 * scale,
      )
    )
      continue;
    labels.push([a, b]);
    label.setAttribute("x", dx);
    label.setAttribute("y", dy + 5);
    el.querySelector("path").setAttribute("d", "M0 0L" + dx + " " + dy);
    break;
  }
}
function camera(onZoom) {
  let z = 1,
    x = 0,
    y = 0,
    drag;
  const svg = $("course");
  function apply() {
    const bound = (v, n) => Math.max(n * (1 - z), Math.min(0, v));
    x = bound(x, 1000);
    y = bound(y, 540);
    $("world").setAttribute("transform", `translate(${x} ${y}) scale(${z})`);
  }
  function zoom(k) {
    const next = Math.min(5, Math.max(1, k * z));
    x = 500 - ((500 - x) * next) / z;
    y = 270 - ((270 - y) * next) / z;
    z = next;
    apply();
    onZoom();
  }
  $("fit").onclick = () => zoom(1 / z);
  $("plus").onclick = () => zoom(1.5);
  $("minus").onclick = () => zoom(1 / 1.5);
  svg.onpointerdown = (e) => {
    if (z === 1 || e.target.closest("[data-car]")) return;
    svg.setPointerCapture(e.pointerId);
    drag = [x, y, e.clientX, e.clientY, svg.getScreenCTM().a];
  };
  svg.onpointermove = (e) => {
    if (!drag) return;
    x = drag[0] + (e.clientX - drag[2]) / drag[4];
    y = drag[1] + (e.clientY - drag[3]) / drag[4];
    apply();
  };
  svg.onlostpointercapture = () => (drag = null);
  function expand(on) {
    $("tracking").classList.toggle("expanded", on);
    document.body.classList.toggle("immersive", on);
    $("expand").textContent = on ? "Collapse" : "Expand";
  }
  $("expand").onclick = () =>
    expand(!document.body.classList.contains("immersive"));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") expand(false);
  });
  return expand;
}

export function tracker({ state, mode, commit, advance, wall }) {
  const root = $("tracking");
  root.innerHTML = panel();
  const expand = camera(() => {
    if (s && $("driver" + s.cars[0].id)) paint();
  });
  let s,
    m,
    frame,
    next,
    t = 0,
    previous = 0,
    end,
    done,
    focus,
    pace;
  let change = null;
  function reset() {
    s = null;
    change = null;
    pause();
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    $("play").textContent = "▶︎ Play";
  }
  function leave() {
    pause();
    expand(false);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  function sync() {
    if (s === state() && pace === mode()) return;
    const fresh = s?.r !== state().r || state().lap <= state().r.done;
    s = state();
    change = null;
    next = null;
    pace = mode();
    t = s.cars[0].time;
    done = s.lap === s.r.laps || !!retirement(s);
    if (fresh) {
      m = motion(s.r);
      $("route").innerHTML = route(m);
      $("markers").replaceChildren();
      $("fit").click();
      focus = player(s).id;
      $("field").selectedIndex = 0;
      const p = reference(s.r);
      $("method").textContent =
        (p
          ? p.label +
            " · " +
            (p.timeline
              ? "Recorded lap pattern"
              : "Measured splits, estimated sector locations")
          : s.r.profile && !s.r.spa
            ? "Custom circuit · preset outline"
            : "Estimated corner speeds") +
        " · Simulated positions and speeds. Pit lane and turns approximate. Dashboard and gaps update at the line.";
    }
    if (!s.cars.some((c) => c.id === focus)) focus = player(s).id;
    $("focus").replaceChildren(
      ...s.cars.map((c, i) => new Option("P" + (i + 1) + " · " + c.name, c.id)),
    );
    $("focus").value = focus;
    $("markers").innerHTML = s.cars
      .map(
        (c) =>
          `<g id="driver${c.id}" data-car="${c.id}"><circle r="10" stroke="#071018" stroke-width="3"/><path stroke="#c5d7ec" stroke-width="1.2" pointer-events="none"/><text y="-18">${c.name}</text></g>`,
      )
      .join("");
    $("order").innerHTML = s.cars
      .map(
        (c, i) =>
          `<button data-id="${c.id}" class="${c.me ? "isMe" : ""}" aria-pressed="${c.id === focus}"><small>${i + 1}</small>${c.name}</button>`,
      )
      .join("");
    $("mapPit").replaceChildren(new Option("Stay out", ""));
    if (!done && s.lap)
      for (const o of $("compound").options) {
        if (!o.disabled)
          $("mapPit").add(new Option("Pit · " + o.text, o.value));
      }
    $("mapPit").disabled = $("mapPit").options.length === 1;
    const { rank, loss } = rejoin(s);
    $("projection").textContent = done
      ? "Session ended"
      : !s.lap
        ? "Complete lap 1 to pit."
        : `Pit now · ~P${rank} (+${loss.toFixed(1)} s) at current gaps. Rivals stay out.`;
    for (const id of ["play", "sector", "skip", "seek"]) $(id).disabled = done;
    $("mapStatus").textContent =
      retirement(s) ||
      [
        s.events[0]?.lap === s.lap ? s.events[0].text : "",
        $("warning").textContent,
      ]
        .filter(Boolean)
        .join(" · ") ||
      "Play to follow the field. Gaps and order reflect the last completed lap.";
    layers();
  }
  function layers() {
    for (const [id, el] of [
      ["numbers", "turnLabels"],
      ["pits", "pitPath"],
      ["splits", "bands"],
    ])
      $(el).style.display = $(id).checked ? "" : "none";
    $("key").innerHTML = [
      $("splits").checked
        ? colors
            .map((c, i) => `<span style="color:${c}">S${i + 1}</span>`)
            .join(" ")
        : "",
      [
        "You · cyan / Focus · gold",
        "S red · M yellow · H white · I green · W blue",
        "Slow · blue → Fast · orange",
      ][$("colorBy").selectedIndex],
    ].join("  ");
    paint();
  }
  function paint() {
    const filter = $("field").selectedIndex,
      by = $("colorBy").selectedIndex;
    const elapsed = t - s.cars[0].time;
    $("timecode").textContent =
      `L${Math.min(s.lap + (elapsed > 0 ? 1 : 0), s.r.laps)} / ${s.r.laps}  ·  ${clock(t)}`;
    const target = s.cars.find((x) => x.id === focus);
    const tracked = next?.cars ?? s.cars;
    const labels = [];
    let shown = 0;
    const scale =
      1 / Math.sqrt($("world").transform.baseVal.getItem(1).matrix.a);
    const ordered = Array.from(s.cars.entries());
    const priority = (c) => (c.id === focus ? 2 : c.me ? 1 : 0);
    ordered.sort((a, b) => priority(b[1]) - priority(a[1]));
    for (const [i, c] of ordered) {
      const car = tracked.find((x) => x.id === c.id) ?? c;
      const x = locate(m, car, t, s.r);
      const selected = c.id === focus;
      const show = [
        true,
        c.me,
        selected,
        Math.abs(c.time - target.time) <= 3,
        i < 5,
        x.pit,
      ][filter];
      const el = $("driver" + c.id);
      if (selected) {
        const gap = c.time - s.cars[0].time;
        const sector = 1 + m.cuts.filter((d) => d <= x.distance).length;
        $("inspect").textContent =
          `${c.name} · L${x.lap} · ${gap ? "+" + gap.toFixed(2) + " s" : "Leader"} · ${x.code} · ${x.pit ? "PIT" : "S" + sector} · ${Math.round(x.distance * 100)}% · ${x.speed ? "~" + Math.round(x.speed) + " km/h" : "—"}${show ? "" : " · filtered"}`;
      }
      el.style.display = show ? "" : "none";
      if (!show) continue;
      shown++;
      const color = [
        c.me ? "#38e3ff" : selected ? "#ffd16a" : "#e2e9f8",
        rubber[x.code],
        `hsl(${218 - Math.min(x.speed / 330, 1) * 193} 90% 65%)`,
      ][by];
      const p = (x.pit ? lane : point)(m.points, x.distance);
      el.setAttribute("transform", mark(p) + " scale(" + scale + ")");
      if (selected || $("names").checked) tag(el, p, scale, labels);
      const circle = el.firstElementChild;
      circle.setAttribute("fill", color);
      circle.setAttribute(
        "stroke",
        selected ? "#fff" : c.me ? "#29ddff" : "#071018",
      );
      circle.setAttribute("r", selected ? 13 : c.me ? 11 : 8);
      el.lastElementChild.style.display =
        selected || $("names").checked ? "" : "none";
      el.querySelector("path").style.display =
        el.lastElementChild.style.display;
      if (selected && el !== $("markers").lastElementChild)
        $("markers").append(el);
    }
    const echo = $("echo");
    echo.style.display = $("ghost").checked && !done ? "" : "none";
    if ($("ghost").checked) {
      const car = tracked.find((c) => c.me);
      const x = locate(m, car, t - rejoin(s).loss, s.r);
      echo.setAttribute("transform", mark(point(m.points, x.distance)));
    }
    $("focus").title = shown + " cars visible";
    $("emptyField").hidden = shown > 0;
  }
  function prepare() {
    if (next) return true;
    try {
      next = step(s, { mode: pace, change });
      end = next.cars[0].time;
      return true;
    } catch (e) {
      pause();
      $("mapStatus").textContent = e.message;
      return false;
    }
  }
  function complete() {
    const before = s;
    commit(next);
    sync();
    if (
      done ||
      nextPit(player(s), s.lap) === s.lap ||
      (player(s).condition <= 25 && player(before).condition > 25) ||
      (s.events !== before.events &&
        /Crossover|next lap|Rain started|Below balanced/.test(s.events[0].text))
    )
      pause();
  }
  function tick(now) {
    if (!prepare()) return;
    t += Math.min(0.25, (now - previous) / 1000) * Number($("rate").value);
    previous = now;
    if (t >= end) complete();
    else paint();
    if (frame) frame = requestAnimationFrame(tick);
  }
  $("play").onclick = () => {
    if (frame) return pause();
    if (!prepare()) return;
    $("play").textContent = "Ⅱ Pause";
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  };
  $("sector").onclick = () => {
    pause();
    if (!prepare()) return;
    const row = next.cars[0].rows.at(-1);
    const cut = m.cuts
      .map((d) => end - row.pace * (1 - m.time(d)))
      .find((x) => x > t + 0.001 && x < end);
    if (cut) {
      t = cut;
      paint();
    } else complete();
  };
  $("skip").onclick = () => {
    pause();
    if (prepare()) complete();
  };
  $("seek").onclick = () => {
    pause();
    advance();
    sync();
    if ($("warning").textContent)
      $("mapStatus").textContent = $("warning").textContent;
  };
  $("mapPit").onchange = () => {
    pause();
    change = $("mapPit").value || null;
    next = null;
    t = s.cars[0].time;
    $("seek").disabled = !!change;
    $("mapStatus").textContent =
      (change ? "Pit for " + change : "Stay out") +
      " · Play or step to run this lap. Pit wall decisions override this selection.";
    paint();
  };
  $("order").onclick = (e) => {
    const button = e.target.closest("button");
    if (button) {
      $("focus").value = button.dataset.id;
      $("focus").onchange();
    }
  };
  $("call").onclick = wall;
  $("focus").onchange = () => {
    focus = +$("focus").value;
    for (const button of $("order").children)
      button.setAttribute("aria-pressed", +button.dataset.id === focus);
    paint();
  };
  $("markers").onclick = (e) => {
    const el = e.target.closest("[data-car]");
    if (el) {
      $("focus").value = el.dataset.car;
      $("focus").onchange();
    }
  };
  for (const id of ["field", "colorBy", ...checks.map((c) => c[0])])
    $(id).onchange = layers;
  return { sync, leave, reset };
}
