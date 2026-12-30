import { engine, sound, beep } from "./audio.js";
import {
  fresh,
  step,
  cities,
  mapFor,
  colors,
  validCity,
  goal,
  plans,
  limit,
  clamp,
  angle,
  dist,
  dir,
  route,
  encode,
} from "./rules.js";
import { draw, prepare, ready } from "./world.js";
import {
  bindInput,
  look,
  sample,
  updateLook,
  clearKeys,
  event,
} from "./input.js";
import { rivals, pilot, order } from "./rivals.js";
import { dispatch } from "./dispatch.js";
import {startShift, tickShift, shiftAction, viewShift, meeting, winner} from "./shift.js";
import {script, bonuses, bonus, jobs, conditions, climate} from "./jobs.js";
import { chart } from "./map.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  game = $("#game"),
  modal = $("dialog");
let state,
  id,
  sock,
  code = new URLSearchParams(location.search).get("room") || "",
  reconnectKey=code?sessionStorage["r"+code]:undefined,
  timer,
  local = false,
  prev = "",
  retry,
  mode = "shift";
let chosen = validCity(Number(localStorage.district)),
  marked = -1,
  active = false,
  loaded = false;
let simTick = 0,
  authTick = 0,
  baseTime = 0,
  sent = 0,
  historyInputs = [],
  predicted,
  oldPlayer;
let displayCars = [],
  snapTime = 0,
  frameId,
  frameTime = 0,
  pausedAt = 0,
  hudAt = 0,
  mapAt = 0,
  raceId = 0;
const clock = () => performance.now();
let follow = 0;
const set = (sel, text) => {
  const el = $(sel);
  if (el.textContent !== String(text)) el.textContent = text;
};
const fill = (html, cls) => {
  prev = "";
  show(html, cls);
};
const instructions =
  "<dl class=instructions><dt>Move</dt><dd>Push the left stick up for speed and curve it to turn. Hold Gas to accelerate or Brake to slow down and reverse. Hold Drift through a turn.</dd><dt>Look around</dt><dd>Drag the street to look around. Tap the camera for helmet or high view. Tap the minimap for the whole city.</dd><dt>Get around on foot</dt><dd>Tap Foot to hop off, then drag the street to turn. The stick now moves in any direction. Tap Bike to ride again.</dd><dt>Night Shift</dt><dd>Clear the first stop to get an optional radio job worth 45 XP. Vote after the run, then pick another job. Each stop you reach still counts if you file early from the pause menu.</dd><dt>Complete the mission</dt><dd>Follow the gold arrows. Jump striped barriers. Boost recharges as you travel. For a scan, stop in the ring and tap Scan.</dd></dl>";
const desktop =
  "<p>Keyboard · WASD or arrows to drive, Space to jump, Shift to boost, X to drift, F to switch, E to scan, C for camera, M for map, P to pause. Q and R strafe on foot.</p>";
const names = {
  shift:"Night Shift",
  quick: "Quick race",
  story: "Story",
  roam: "Free ride",
  classic: "Street race",
  cup: "Office Cup",
  secret: "Sabotage",
  crew: "Team relay",
};
const icon = (p) =>
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  p +
  '"/></svg>';
const hostIcon = icon("M4 21V3m0 1c6-4 9 4 16 0v11c-7 4-10-4-16 0");
const joinIcon = icon(
  "M12 20v-2c0-5-10-5-10 0v2m8-13a3 3 0 1 1-6 0 3 3 0 1 1 6 0M15 4a3 3 0 0 1 0 6m1 4c4 0 6 1 6 4v2",
);
let audible = false;
function soundIcon() {
  $("#sound").innerHTML = icon(
    "M3 9h4l5-4v14l-5-4H3z " +
      (audible ? "M16 8q4 4 0 8m3-11q7 7 0 14" : "M16 10l5 5m-5 0 5-5"),
  );
  $("#sound").setAttribute("aria-pressed", audible);
}
soundIcon();
$("#sound").onclick = () => {
  audible = !audible;
  sound(audible);
  soundIcon();
};
function toast(s) {
  $("#toast").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 3000);
}
function show(html, cls = "") {
  if (html !== prev) {
    main.innerHTML = '<section class="' + cls + '">' + html + "</section>";
    prev = html;
  }
}

function help() {
  modal.innerHTML =
    "<small>Field guide</small><h2>Controls</h2>" +
    instructions +
    desktop +
    "<button class=hot>Got it</button>";
  modal.querySelector("button").onclick = () => modal.close();
  modal.showModal();
}
$("#help").onclick = help;
import { renderBike } from "./bike.js";
const paints = [
  "Vermilion",
  "Lagoon",
  "Amethyst",
  "Saffron",
  "Lotus",
  "Cobalt",
  "Lime",
  "Tangerine",
];
let livery = clamp(Number(localStorage.livery) || 0, 0, 7);
function garage() {
  show(
    '<small>Rider setup</small><h2>Garage</h2><canvas id=model width=720 height=455 aria-label="Drag to rotate motorcycle"></canvas><div class=pick><b id=tint></b> <span>Drag to rotate</span></div><div class=swatches>' +
      colors
        .map(
          (c, i) =>
            '<button aria-label="' +
            paints[i] +
            '" data-paint="' +
            i +
            '" style="--paint:' +
            c +
            '"></button>',
        )
        .join("") +
      '</div><div class=row><select aria-label="Graphics detail" id=quality><option value=auto>Auto graphics</option><option value=high>High detail</option><option value=lite>Performance</option></select></div><button class=hot id=save>Done</button>',
  );
  const surface = $("#model"),
    g = surface.getContext("2d");
  let angle = 0.95;
  function render() {
    g.clearRect(0, 0, 720, 455);
    const grad = g.createRadialGradient(360, 185, 3, 360, 185, 360);
    grad.addColorStop(0, "#536574");
    grad.addColorStop(1, "#081318");
    g.fillStyle = grad;
    g.fillRect(0, 0, 720, 455);
    g.fillStyle = "#020914b0";
    g.beginPath();
    g.ellipse(360, 393, 242, 33, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = colors[livery] + "bb";
    g.lineWidth = 2;
    g.stroke();
    renderBike(g, 360, 386, 180, 0, angle, 0.166, colors[livery], 1, true, 30);
    $("#tint").textContent = paints[livery];
    $("#tint").style.color = colors[livery];
    for (let el of document.querySelectorAll("[data-paint]"))
      el.setAttribute("aria-pressed", Number(el.dataset.paint) === livery);
  }
  let pointer;
  surface.onpointerdown = (e) => {
    pointer = e.clientX;
    surface.setPointerCapture(e.pointerId);
  };
  surface.onpointermove = (e) => {
    if (pointer === undefined) return;
    angle += (e.clientX - pointer) * 0.019;
    pointer = e.clientX;
    render();
  };
  surface.onlostpointercapture = () => (pointer = undefined);
  for (let el of document.querySelectorAll("[data-paint]"))
    el.onclick = () => {
      livery = Number(el.dataset.paint);
      localStorage.livery = livery;
      render();
    };
  $("#quality").value = localStorage.quality || "auto";
  $("#quality").onchange = (e) => (localStorage.quality = e.target.value);
  $("#save").onclick = home;
  render();
}

const descriptions = {
  shift:"Endless jobs on changing streets. With 3+ riders, find the insider between runs. Duos get radio mysteries. Vote for the next job and build your score.",
  classic:
    "Collect the case, reach the relay, then deliver it. Pick your own route. Fastest delivery wins.",
  crew: "Together, light all six beacons in 125 seconds. Split up and use the map to call a destination.",
  secret:
    "A hidden saboteur can jam checkpoints. Jump through a jam or vote to expose the saboteur.",
  cup: "Simultaneous heats of up to eight. The top half advance to the next city until the final.",
};
const back = "<button class=back id=back>‹ Back</button>";
function home() {
  if (code) return setup(false);
  fill(
    "<h1>Gully<span>Rush</span></h1><button class=hot id=night>" +
      icon("M4 4v16L20 12z") +
      "Night Shift<span class=forever>Endless</span></button><div class=pair><button id=create>" +
      hostIcon +
      "Host game</button><button id=join>" +
      joinIcon +
      "Join game</button></div><div class=secondary><button id=story>Story</button><button id=quick>Quick race</button><button id=free>Free ride</button><button id=garage>Garage</button></div>",
    "splash",
  );
  $("#night").onclick = startSolo;
  $("#story").onclick = () => chapters("story");
  $("#free").onclick = () => chapters("roam");
  $("#quick").onclick = () => chapters("quick");
  $("#garage").onclick = garage;
  $("#create").onclick = () => setup(true);
  $("#join").onclick = () => setup(false);
}
function backdrop(i) {
  return (
    "background-image:url(/city" +
    i +
    ".webp);background-position:center;background-size:cover"
  );
}
function chapters(kind) {
  const story = kind === "story",
    quick = kind === "quick",
    completed = cities.filter((_, i) => localStorage["best" + i]).length;
  fill(
    back +
      "<small>" +
      (story
        ? "Midnight Relay  /  " + completed + " of 6 complete"
        : quick
          ? "Solo  /  3 computer riders"
          : "Explore  /  No time limit") +
      "</small><h2>" +
      (story ? "Story missions" : quick ? "Quick race" : "Free ride") +
      "</h2><div class=grid>" +
      cities
        .map(
          (info, i) =>
            '<button class=cityTile data-town="' +
            i +
            '" style="' +
            backdrop(i) +
            '"><b>0' +
            (i + 1) +
            "</b>" +
            (story && localStorage["best" + i] ? "<em>✓</em>" : "") +
            "<span>" +
            (story ? info.title : info.tag) +
            "</span><strong>" +
            info.name +
            "</strong></button>",
        )
        .join("") +
      "</div><p>" +
      (story
        ? "Your best times stay on this device. Keep going after the final with endless jobs."
        : quick
          ? "Beat three rivals through three checkpoints. Follow the gold arrows and boost on straight roads."
          : "Discover six local stops per city. Tap the minimap to pick your next stop.") +
      "</p>"+(story?"<button id=shiftStory class=hot>Night Shift · Endless jobs</button>":""),
    "wide",
  );
  $("#back").onclick = home;
  if($("#shiftStory"))$("#shiftStory").onclick=startSolo;
  for (let tile of document.querySelectorAll("[data-town]"))
    tile.onclick = () => {
      chosen = +tile.dataset.town;
      localStorage.district = chosen;
      if (story) brief(chosen);
      else begin(kind, chosen);
    };
}
function brief(i) {
  chosen = i;
  localStorage.district = i;
  const info = cities[i];
  fill(
    back +
      "<small>Chapter 0" +
      (i + 1) +
      " / " +
      info.name +
      "</small><h2>" +
      info.title +
      '</h2><div class=artStrip style="' +
      backdrop(i) +
      '">' +
      info.tag +
      "</div><p>" +
      info.intro +
      "</p><ol class=missionList>" +
      plans(i, "story")
        .map(
          (s) =>
            "<li><strong>" +
            s.name +
            "</strong><span>" +
            s.action +
            "</span></li>",
        )
        .join("") +
      "</ol><button class=hot id=go>Start mission · " +
      info.time +
      "s</button><button class=sub id=guideBtn>Controls</button>",
    "compact",
  );
  $("#back").onclick = () => chapters("story");
  $("#guideBtn").onclick = help;
  $("#go").onclick = () => begin("story", i);
}
function setup(host) {
  const options = Object.keys(descriptions)
    .map(
      (m) =>
        '<button class=mode data-mode="' +
        m +
        '">' +
        names[m] +
        "<span>" +
        (m === "secret" ? "4–8" : m === "cup" ? "2–100" : "2–8") +
        " players</span></button>",
    )
    .join("");
  fill(
    back +
      "<small>Multiplayer</small><h2>" +
      (host ? "Host game" : "Join game") +
      '</h2><label for=name>Rider name</label><input maxlength=14 id=name placeholder="Your nickname" autocomplete=nickname>' +
      (host
        ? "<label for=town>Starting city</label><select id=town>" +
          cities
            .map(
              (s, i) =>
                '<option value="' +
                i +
                '">' +
                s.name +
                " · " +
                s.tag +
                "</option>",
            )
            .join("") +
          "</select><label>Game mode</label>" +
          options +
          "<p id=desc></p>"
        : '<label for=code>Room code</label><input maxlength=6 placeholder="6 characters" id=code><p>Get a code from the host or scan their QR.</p>') +
      "<button class=hot id=go>" +
      (host ? "Create room" : "Join room") +
      "</button>",
    "compact",
  );
  $("#name").value = localStorage.runner || "";
  if (host) {
    $("#town").value = chosen;
    $("#town").onchange = (e) => {
      chosen = +e.target.value;
      localStorage.district = chosen;
    };
    function pick(m) {
      mode = m;
      $("#desc").textContent = descriptions[m];
      for (let b of document.querySelectorAll(".mode"))
        b.setAttribute("aria-pressed", m === b.dataset.mode);
    }
    pick(mode);
    for (let b of document.querySelectorAll(".mode"))
      b.onclick = () => pick(b.dataset.mode);
  } else $("#code").value = code;
  $("#back").onclick = () => {
    disconnect();
    home();
  };
  $("#go").onclick = () => {
    const value = host ? "" : $("#code").value.trim().toUpperCase();
    if (!host && !/^[A-F0-9]{6}$/.test(value))
      return toast("Enter a six-character room code");
    connect(value, host ? mode : undefined);
  };
  main.onkeydown = (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT") $("#go")?.click();
  };
}
function disconnect() {
  clearInterval(soloTimer);soloRoom=null;
  clearTimeout(retry);
  if (sock?.leave) sock.leave();
  else sock?.close();
  sock = null;
  state = null;
  if (code && sessionStorage["r"+code]===reconnectKey) delete sessionStorage["r" + code];
  reconnectKey=undefined;
  code = "";
  history.replaceState(null, "", location.pathname);
}
function connect(room, kind) {
  clearTimeout(retry);
  local = false;
  const name = $("#name")?.value.trim() || localStorage.runner;
  if (!name) return toast("Choose a nickname");
  if ($("#go")) {
    $("#go").disabled = true;
    $("#go").textContent = "Connecting…";
  }
  localStorage.runner = name;
  let s = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") + location.host,
  );
  sock = s;
  s.onopen = () =>
    s.send(
      JSON.stringify({
        code: room,
        name,
        mode: kind,
        city: chosen,
        paint: localStorage.livery === undefined ? undefined : livery,
        // A manually typed room code is a fresh join. Only a reload or a network retry resumes a rider.
        key:room===code ? reconnectKey:undefined,
      }),
    );
  s.onmessage = (e) => {
    if (sock !== s) return;
    const v = JSON.parse(e.data);
    if (v.error) {
      toast(v.error);
      if (!state) {
        sock = null;
        s.close();
        if(reconnectKey&&sessionStorage["r"+room]===reconnectKey)delete sessionStorage["r" + room];
        reconnectKey=undefined;
        if ($("#go")) {
          $("#go").disabled = false;
          $("#go").textContent = kind ? "Create room" : "Join room";
        } else home();
      }
      return;
    }
    if (v.key) {
      id = v.id;
      code = v.code;
      reconnectKey=v.key;
      sessionStorage["r" + code] = v.key;
      history.replaceState(null, "", "?room=" + code);
      return;
    }
    receive(v);
  };
  s.onclose = () => {
    if (s !== sock || local) return;
    toast(code ? "Reconnecting…" : "Could not connect. Please try again.");
    stop();
    state = null;
    if (code) {
      setup(false);
      retry = setTimeout(() => connect(code), 1500);
    } else setup(!!kind);
  };
}
function send(cmd, payload = {}) {
  if(local&&soloRoom){
    shiftAction(soloRoom,soloRoom.ps[0],{cmd,round:state.round,...payload});
    return syncSolo();
  }
  if (sock?.readyState === 1)
    sock.send(JSON.stringify({ cmd, round: state?.round, ...payload }));
}
function lobby(v) {
  const min = v.mode === "secret" ? 4 : 2;
  show(
    '<img alt="Room QR" src="/qr/' +
      code +
      '"><small>' +
      names[v.mode] +
      "</small><h2>" +
      code +
      "</h2><p>" +
      cities[v.city].name +
      " · " +
      v.names.length +
      " joined</p><button id=share>Copy invite link</button><div class=people>" +
      v.names.map((n) => "<span>" + n + "</span>").join("") +
      "</div><p>" +
      descriptions[v.mode] +
      "</p>" +
      (v.mode === "secret"
        ? "<p>The saboteur must finish and keep more than half the others from delivering. After a jam, 60% of the other riders can vote to stop further jams.</p>"
        : "") +
      "<p>Push the stick up or hold Gas. Follow the gold trail. Use the map to navigate.</p>" +
      (v.host
        ? "<button class=hot id=start " +
          (v.names.length < min ? "disabled" : "") +
          ">" +
          (v.names.length < min
            ? "Need " + (min - v.names.length) + " more"
            : "Start game") +
          "</button>"
        : "<p>Waiting for the host…</p>") +
      "<div class=row><button id=exit class=small>Leave room</button></div>",
    "compact",
  );
  $("#share").onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      toast("Invite copied");
    } catch {
      prompt("Invite link", location.href);
    }
  };
  if ($("#start")) $("#start").onclick = () => send("start");
  $("#exit").onclick = exit;
}
function stop() {
  active = false;
  raceId++;
  cancelAnimationFrame(frameId);
  if (modal.open) modal.close();
  pausedAt = 0;
  engine(null, false);
  document.body.classList.remove("play");
  game.hidden = true;
  main.hidden = false;
  clearKeys();
}
function exit() {
  stop();
  disconnect();
  home();
}
function results(v) {
  const c = v.cars.find((p) => p.id === id) || v.cars[0],
    info = cities[v.city];
  if (v.mode === "quick") {
    const pos = v.cars.indexOf(c) + 1;
    if (c.done)
      localStorage["raceBest" + v.city] = Math.min(
        c.done,
        Number(localStorage["raceBest" + v.city]) || Infinity,
      ).toFixed(2);
    fill(
      "<small>" +
        info.name +
        " / Quick race</small><h2>" +
        (c.done ? (pos === 1 ? "You win!" : "Place " + pos) : "Time’s up") +
        "</h2>" +
        v.cars
          .map(
            (p, i) =>
              '<div class="result ' +
              (p.id === id ? "mine" : "") +
              '"><strong>' +
              (i + 1) +
              '</strong><i style="background:' +
              colors[p.paint] +
              '"></i><span>' +
              p.name +
              "</span><span>" +
              (p.done ? p.done.toFixed(2) + "s" : p.n + " / 3") +
              "</span></div>",
          )
          .join("") +
        "<p>" +
        Math.floor(c.km) +
        " m · " +
        c.hits +
        " impacts" +
        (localStorage["raceBest" + v.city]
          ? " · Best " + localStorage["raceBest" + v.city] + "s"
          : "") +
        "</p><button class=hot id=rerun>Race again</button><div class=row><button id=towns>Cities</button><button id=exit>Home</button></div>",
    );
    $("#rerun").onclick = () => begin("quick", v.city);
    $("#towns").onclick = () => chapters("quick");
  } else if (local) {
    const pb = Number(localStorage["best" + v.city]) || Infinity;
    if (c.done) localStorage["best" + v.city] = Math.min(pb, c.done).toFixed(2);
    fill(
      '<div class=artStrip style="' +
        backdrop(v.city) +
        '">' +
        info.name +
        "</div><small>" +
        info.title +
        "</small><h2>" +
        (c.done ? "On air!" : "Time’s up") +
        "</h2><p>" +
        (c.done
          ? info.outro
          : "You reached " +
            c.n +
            " of " +
            plans(v.city, v.mode,v.variant).length +
            " stops. Use the stick to line up the next turn, then hit boost.") +
        "</p>" +
        "<p>" +
        Math.round(c.km) +
        " m travelled · " +
        c.hits +
        " impacts" +
        (c.done
          ? "<br>Time " +
            c.done.toFixed(2) +
            "s · Best " +
            localStorage["best" + v.city] +
            "s"
          : "") +
        "</p>" +
        (c.done && v.city < 5
          ? "<button class=hot id=next>Next · " +
            cities[v.city + 1].name +
            "</button>"
          : "") +
        (c.done ? "<button class="+(v.city===5?"hot":"sub")+" id=continueShift>Continue · Endless Night Shift</button>" : "") +
        "<div class=row><button id=rerun>Retry</button><button id=chapters>Chapters</button></div><button class=sub id=exit>Home</button>",
    );
    if($("#continueShift"))$("#continueShift").onclick=startSolo;
    if ($("#next")) $("#next").onclick = () => brief(v.city + 1);
    $("#chapters").onclick = () => chapters("story");
    $("#rerun").onclick = () => begin(v.mode, v.city);
  } else {
    const team = v.mode === "crew",
      inter = v.phase === "break";
    show(
      "<small>" +
        names[v.mode] +
        " / " +
        info.name +
        " / " +
        v.round +
        "</small><h2>" +
        (inter
          ? (v.qualified ? "Qualified" : "Spectating") +
            " · " +
            Math.ceil(v.pause) +
            "s"
          : team
            ? v.crew === 63
              ? "Team victory"
              : "Time’s up"
            : v.cars[0].name + " wins") +
        "</h2>" +
        (inter
          ? "<p>Next city · " + cities[(v.city + 1) % 6].name + "</p>"
          : team
            ? "<p>" + countBits(v.crew) + " of 6 beacons lit together</p>"
            : "") +
        v.cars
          .map(
            (p, i) =>
              '<div class="result ' +
              (p.id === id ? "mine" : "") +
              '"><strong>' +
              (team ? "•" : i + 1) +
              '</strong><i style="background:' +
              colors[p.paint ?? p.c] +
              '"></i><span>' +
              p.name +
              "</span><span>" +
              (p.done
                ? p.done.toFixed(2) + "s"
                : p.n + (team ? " visited" : " / 3")) +
              "</span></div>",
          )
          .join("") +
        (v.who
          ? "<p>Saboteur · " +
            v.who +
            "<br>" +
            v.win +
            " won the mission<br>" +
            v.log.join("<br>") +
            "</p>"
          : "") +
        (v.host && !inter
          ? "<button class=hot id=again>Rematch lobby</button>"
          : "") +
        "<button class=sub id=exit>Home</button>",
      "compact",
    );
    if ($("#again")) $("#again").onclick = () => send("again");
  }
  $("#exit").onclick = exit;
}
const countBits = (b) => b.toString(2).replaceAll("0", "").length;
const waiting = ready
  .then(() => (loaded = true))
  .catch(() => {
    toast("A city texture could not load. Reload to retry.");
    return false;
  });
async function begin(type, i) {
  if (!loaded) {
    toast("Loading the streets…");
    let menu = main.firstElementChild;
    if (!(await waiting)) {
      toast("Refresh to reload the city textures");
      return;
    }
    if (menu !== main.firstElementChild || active) return;
  }
  local = true;
  id = 1;
  code = "";
  let p = { ...fresh(i), id, c: 0, name: "YOU", paint: livery };
  state = {
    city: i,
    phase: "race",
    mode: type,
    t: type === "roam" ? 0 : -2,
    round: 1,
    cars: [p],
    events: [],
    crew: 0,
  };
  if (type === "quick") state.cars.push(...rivals(i, livery));
  startGame(state);
}
function me(v) {
  return v.cars.find((p) => p.id === id) || v.cars[0];
}
const ownEvents = (v) => (v.spy ? [] : v.events);
function startGame(v) {
  $("#follow").hidden = true;
  active = true;
  raceId++;
  const token = raceId;
  if (modal.open) modal.close();
  marked = -1;
  pausedAt = 0;
  follow = 0;
  clearKeys();
  main.hidden = true;
  game.hidden = false;
  document.body.classList.add("play");
  look.yaw = look.pitch = 0;
  $("#toast").textContent = "";
  $("#count").textContent = loaded ? "" : "Loading…";
  $("#tip").textContent = "";
  $("#role").innerHTML = "";
  game.classList.remove("jammed");
  $("#pad").hidden = !!v.watch;
  historyInputs = [];
  simTick = authTick = Math.round(v.t * 20);
  sent = 0;
  predicted = { ...me(v) };
  oldPlayer = { ...predicted };
  if (!local && !v.watch) {
    for (
      let n = Math.max(1, simTick - 79, predicted.ack + 1);
      n <= simTick;
      n++
    )
      historyInputs.push([n, encode()]);
  }
  displayCars = v.cars.map((c) => ({ ...c }));
  snapTime = baseTime = clock();
  baseTime -= simTick * 50;
  setupRole(v);
  if(v.mode==="shift"&&!v.watch){
    $("#role").insertAdjacentHTML("beforeend",'<button id=repair hidden></button><button id=divert hidden></button>');
    $("#repair").onclick=()=>send("repair");
    $("#divert").onclick=()=>{
      const alt=mapFor(v.city,v.variant).alt;
      popup(`<small>Radio offer · +45 XP</small><h2>${alt.caption}</h2><p>${alt.story}</p><div class="clue"><b>${alt.name}</b>${alt.action}</div><p>This replaces stop two. Your finish stays the same.${local?"":" The room clock is running."}</p>
      <button class=hot id=divertNow>${predicted.detour?"Return to original route":"Take the call"}</button>
      <button class=sub id=resume>${predicted.detour?"Keep this call":"Stay on route"}</button>`);
      $("#divertNow").onclick=()=>{
        modal.addEventListener("close",()=>{if(active&&state.mode==="shift"&&predicted.n===1)event("detour");},{once:true});
        modal.close();
      };
    };
  }
  waiting.then((ok) => {
    if (token !== raceId) return;
    if (!ok) {
      stop();
      disconnect();
      home();
      toast("Reload to retry loading the city");
      return;
    }
    prepare(v.city,v.variant);
    if (local) baseTime = clock() - simTick * 50;
    frameTime = clock();
    hudAt = mapAt = 0;
    requestNext();
  });
}
function receive(v) {
  const changed = !active || state?.round !== v.round;
  state = v;
  if (v.phase !== "race") {
    if (active) stop();
    if (v.phase === "lobby") lobby(v);
    else if(v.mode==="shift")shiftUI(v);
    else results(v);
    return;
  }
  if (changed) {
    startGame(v);
    return;
  }
  const now = clock();
  snapTime = now;
  authTick = Math.round(v.t * 20);
  const diff = (now - baseTime) / 50 - authTick;
  if (Math.abs(diff) > 12) baseTime = now - authTick * 50;
  else baseTime += clamp(diff * 6, -8, 8);
  const c = me(v);
  if (v.watch) {
    predicted = { ...c };
    return;
  }
  // Accept the last authoritative snapshot and replay unacknowledged controls.
  historyInputs = historyInputs.filter((pair) => pair[0] > c.ack);
  if (c.ack > simTick) simTick = c.ack;
  predicted = { ...c };
  for (const [n, input] of historyInputs)
    step(predicted, n / 20, input, v.mode, ownEvents(v));
  if (dist(oldPlayer, predicted) > 6) oldPlayer = { ...predicted };
}
function requestNext() {
  frameId = requestAnimationFrame(frame);
}
function simulate(v, now) {
  const deadline = limit(v.city, v.mode,v.variant);
  const capped = deadline ? deadline * 20 : Infinity;
  const wall = Math.min(capped, Math.floor((now - baseTime) / 50));
  if (simTick < wall - 80) {
    simTick = wall - 80;
    historyInputs = [];
  }

  while (simTick < wall) {
    const n = ++simTick;
    if (n <= 0 || v.watch || predicted.done) continue;
    const input = sample(),
      progress = predicted.n,
      air = predicted.j;
    oldPlayer = { ...predicted };
    step(predicted, n / 20, input, v.mode, ownEvents(v));
    if (predicted.n > progress) beep(predicted.done ? "done" : "stop");
    else if (predicted.j > air) beep("jump");
    if (v.mode === "quick") {
      for (const p of v.cars)
        if (p.id !== id && !p.done) step(p, n / 20, pilot(p, n / 20), "quick");
    }
    if (!local) historyInputs.push([n, input]);
  }
  if (!local && !v.watch && historyInputs.length && now - sent >= 66) {
    if (historyInputs.length > 80)
      historyInputs.splice(0, historyInputs.length - 80);
    send("drive", {
      pin: v.mode === "crew" ? marked : undefined,
      first: historyInputs[0][0],
      inputs: historyInputs.map((pair) => pair[1]),
    });
    sent = now;
  }
  v.t = simTick / 20;
  if (local) {
    v.cars[v.cars.findIndex((p) => p.id === id)] = predicted;
    if (v.mode === "quick") {
      snapTime = now;
      v.cars = order(v.cars, v.t);
    }
    if (predicted.done || simTick >= capped) {
      if(soloRoom){finishSolo();return false;}
      v.phase = "results";
      stop();
      results(v);
      return false;
    }
  }
  return true;
}
const mix = (a, b, t) => a + (b - a) * t;
function smoothing(v, now, dt) {
  const alpha = clamp((now - baseTime) / 50 - simTick, 0, 1);
  displayCars = v.cars.map((next) => {
    if (next.id === id && !v.watch) {
      return {
        ...predicted,
        x: mix(oldPlayer.x, predicted.x, alpha),
        z: mix(oldPlayer.z, predicted.z, alpha),
        a: oldPlayer.a + angle(predicted.a - oldPlayer.a) * alpha,
      };
    }
    const last = displayCars.find((c) => c.id === next.id) || next;
    const delta = Math.min(0.32, Math.max(0, (now - snapTime) / 1000)),
      amt = dist(last, next) > 16 ? 1 : 1 - Math.exp(-dt * 11);
    const d = next.done ? 0 : next.v * delta;
    return {
      ...next,
      x: mix(last.x, next.x + Math.sin(next.a) * d, amt),
      z: mix(last.z, next.z + Math.cos(next.a) * d, amt),
      a: last.a + angle(next.a - last.a) * amt,
    };
  });
}

function navigation(v, c) {
  const goalObj = goal(c, v.t, v.mode, marked, v.crew);
  return { o: goalObj, path: route(c, goalObj) };
}
function perspective(v) {
  const you = me(v);
  if (local || (!v.watch && !you.done)) return you;
  const live = v.cars.filter((p) => !p.done&&!p.retired);
  return live[follow % live.length] || you;
}
function frame() {
  if (!active) return;
  let now = clock(),
    v = state;
  if (now - frameTime < 13) {
    requestNext();
    return;
  }
  if (pausedAt) {
    frameTime = now;
    requestNext();
    return;
  }
  let dt = clamp((now - frameTime) / 1000, 0.003, 0.13);
  frameTime = now;
  if (!simulate(v, now)) return;
  smoothing(v, now, dt);
  const scene = { ...v, cars: displayCars },
    c = perspective(scene);
  if (!local && c.id !== id) scene.watch = true;
  updateLook(c, dt);
  const { o, path } = navigation(scene, c);
  const jammed=scene.blackout>scene.t&&!scene.spy&&!scene.watch;
  game.classList.toggle("jammed",!!jammed);
  if(jammed&&modal.open&&$("#atlas"))modal.close();
  const cam = draw(scene, c, look, o, jammed?[c]:path, id, now);
  if (now - hudAt > 49) {
    hud(scene, c, o, path, cam);
    hudAt = now;
  }
  if (now - mapAt > 65) {
    chart($("#mini"), scene, c, o, path, false, cam.yaw);
    if (modal.open && $("#atlas")) drawFullMap(scene, c, o, path);
    mapAt = now;
  }
  engine(c, !c.done && v.t >= 0);
  requestNext();
}
function hud(v, c, o, path, cam) {
  game.classList.toggle("visor", cam.cockpit && !c.foot);
  const total = plans(v.city, v.mode,v.variant).length,
    team = v.mode === "crew",
    free = v.mode === "roam";
  const n = team ? countBits(c.mask | v.crew) : c.n;
  const rank = v.cars.findIndex((p) => p.id === id) + 1;
  const left = Math.ceil(Math.max(0, limit(v.city, v.mode,v.variant) - Math.max(0, v.t)));
  const town = cities[v.city];
  set(
    "#time",
    free
      ? Math.round(c.km) + " m"
      : Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"),
  );
  set(
    "#ticker",
    v.watch
      ? "Watching · " + c.name
      : ((local && v.mode !== "quick") || team
          ? team
            ? "Team"
            : town.name
          : "#" + rank + "/" + v.cars.length) +
          " · " +
          n +
          "/" +
          total,
  );
  const d = o ? Math.ceil(dist(o, c)) : 0;
  set("#place", o ? o.name : free ? "City explored" : "Delivered");
  set(
    "#task",
    o
      ? o.action + " · " + d + " m"
      : free
        ? "Keep exploring"
        : "Waiting for results",
  );
  $("#progress span").style.width = (100 * n) / total + "%";
  $("#compass").style.transform =
    "rotate(" +
    (path.length > 1 ? angle(dir(c, path[1]) - cam.yaw) : 0) +
    "rad)";
  set("#speed", Math.round(Math.abs(c.v) * 3.6));
  $("#fuel i").style.width = Math.round(c.nos) + "%";
  set(
    "#streetName",
    c.foot
      ? "On foot"
      : c.v < -0.1
        ? "Reverse"
        : v.mode === "cup"
          ? "Heat " + v.heat + "/" + v.total
          : town.name,
  );
  $("#pad").hidden = !!(c.done || v.watch);
  $("#follow").hidden = !v.watch || v.cars.filter((p) => !p.done&&!p.retired).length < 2;
  if ($("#ability")) $("#ability").hidden = v.watch || !!c.done;
  if($("#divert")){
    $("#divert").hidden=v.watch||c.n!==1;
    set("#divert",c.detour?"On call · +45 XP":"Radio offer · +45 XP");
  }
  $("#use").hidden = !(o?.type === "scan" && d <= 14);
  $("#jump").classList.toggle("air", c.j > 0);
  $("#switch").classList.toggle(
    "focus",
    o?.type === "foot" && d < 35 && !c.foot,
  );
  $("#nitro").classList.toggle("low", c.nos < 10);
  set(
    "#count",
    v.t < 0
      ? Math.ceil(-v.t)
      : !free && v.t < 0.58
        ? "GO"
        : c.done
          ? "Delivered"
          : "",
  );
  let next = path.length > 2 ? path[1] : o;
  let after =
    path.length > 2
      ? path[2]
      : !(free || team) && o?.type === "ride"
        ? plans(v.city, v.mode,v.variant)[c.n + 1]
        : null;
  const bend = after && next ? angle(dir(next, after) - dir(c, next)) : 0;
  const upcoming =
    next &&
    dist(c, next) < 53 &&
    Math.abs(bend) > 0.62 &&
    Math.abs(bend) < 2.45 &&
    Math.abs(angle(dir(c, next) - c.a)) < 0.7;
  const near = mapFor(v.city,v.variant).hazards.find(
    (b) => dist(b, c) < 13 && Math.abs(angle(dir(c, b) - c.a)) < 0.3,
  );
  let tip = "";
  if (v.watch)
    tip = (state.pending?"Riding next · Watching ":state.watch ? "Following " : "Delivered • Watching ") + c.name;
  else if (v.t < 0) tip = "Push up to move • Drag to look";
  else if (c.done) tip = "Waiting for the other riders";
  else if (c.slow) tip = "Slowed down";
  else if(o?.type==="speed" && d<14 && c.v<16.66)tip="Back up and boost through";
  else if (o?.type === "scan" && d >= 15 && d < 42 && c.v > 13)
    tip = "Brake for the scan";
  else if (o?.type === "scan" && d <= 14)
    tip = Math.abs(c.v) > 5 ? "Brake inside the ring" : "Tap scan to transmit";
  else if (o?.type === "foot" && d < 35 && !c.foot)
    tip = "Tap Foot to dismount";
  else if (o?.type === "jump" && d < 25) tip = "Jump in the gold ring";
  else if(o?.type==="tail"&&d<35)tip="Within 23 m · "+Math.floor((c.meter||0)*100/60)+"% copied";
  else if(o?.type==="hold"&&d<34)tip=Math.abs(c.v)>2?"Brake and stay in the ring":"Hold still · "+Math.floor((c.meter||0)*100/40)+"%";
  else if(o?.type==="drift"&&d<40)tip=c.foot?"Switch to Bike":"Turn and hold Drift at speed";
  else if(o?.type==="speed"&&d<55)tip=c.foot?"Switch to Bike":"Hold Boost · 60 km/h";
  else if(o?.type==="boost"&&d<40)tip=c.foot?"Switch to Bike":"Hold Boost in the ring";
  else if(o?.type==="sprint"&&d<40)tip=c.foot?"Hold Sprint in the ring":"Tap Foot then hold Sprint";
  else if (upcoming)
    tip =
      (bend > 0 ? "Right" : "Left") + " in " + Math.ceil(dist(c, next)) + " m";
  else if(c.stamp>0 && c.extra && c.n===2)tip="Radio job · +45 XP";
  else if (c.stamp > 0)
    tip = free || team ? town.spots[c.last] + " reached" : "Checkpoint cleared";
  else if (v.mode === "secret" && v.who) tip = v.who + " exposed";
  else if ((v.mode === "secret"||v.mode==="shift") && v.clue && v.events.at(-1)?.at + 4 > v.t)
    tip = v.mode==="shift"?"Jammed · "+v.clue:v.clue;
  else if (near && !c.j) tip = "Jump or steer clear";
  else if (!local && clock() - snapTime > 2300) tip = "Syncing with room…";
  else if (v.mode === "crew" && v.t < 11 && c.km < 3)
    tip = "Tap map • Pick a team stop";
  else if (v.t < 8 && c.km < 3)
    tip = c.foot ? "Drag to turn • Stick to move" : "Push up or hold Gas";
  else if (v.mode==="shift"&& v.t<6) tip=script(v.variant)[0]+" · "+conditions[climate(v.variant)][0];
  else if (c.foot && c.actCD > 0) tip = "Swipe to turn";
  else if (c.boost || c.v > 29) tip = "Boost";
  else if (!o && free) tip = "All six stops found";
  else if (
    path.length > 1 &&
    Math.abs(angle(dir(c, path[1]) - c.a)) > 2.45 &&
    d > 15
  )
    tip = "Turn around";
  if($("#repair")){
    const blocked=v.blackout>v.t&&!v.spy&&!v.watch;
    $("#repair").hidden=!blocked;
    if(blocked){
      $("#divert").hidden=true;
      $("#repair").disabled=!!v.fixed;
      set("#repair",(v.fixed?"Sent":"Repair GPS")+" · "+v.repairs+"/2");
      tip="GPS cut · "+Math.ceil(v.blackout-v.t)+"s";
    }
  }
  set("#tip", tip);
  if ($("#ability")) {
    set(
      "#ability",
      v.who
        ? "Exposed · " + v.who
        : v.spy
          ? v.uses
            ? v.t < v.next
              ? "Jam in " + Math.ceil(v.next - v.t) + "s"
              : "Jam · " + v.uses
            : "No jams left"
          : "Vote",
    );
    $("#ability").disabled =
      !!v.who || (v.spy && (!v.uses || v.t < v.next)) || (!v.spy && !v.clue);
  }
}
function setupRole(v) {
  if ((v.mode !== "secret" && !(v.mode==="shift"&&v.spy)) || v.watch) return;
  $("#role").innerHTML = "<button id=ability>Role</button>";
  $("#ability").onclick = () => {
    let v = state;
    const labels = v.spy
      ? (v.mode==="shift"?[...plans(v.city,v.mode,v.variant),mapFor(v.city,v.variant).alt].filter(o=>!["chase","tail"].includes(o.type)):mapFor(v.city,v.variant)
          .spots.slice(0, 3))
          .map((p) => [p.q, p.name+(p.caption?" · Radio offer":"")])
      : v.cars.filter((p) => p.id !== id).map((p) => [p.id, p.name]);
    if(v.mode==="shift"&&v.canCut)labels.unshift([-1,"Cut GPS · 14 seconds"]);
    popup(
      "<small>Sabotage</small><h2>" +
        (v.spy ? (v.mode==="shift"?"Traitor tools":"Jam a stop") : "Cast a vote") +
        "</h2><p>" +
        (v.spy
          ? v.mode==="shift"?"Jam a stop for 18 seconds or cut navigation once. Two riders can repair GPS.":"Rivals passing this stop lose speed and boost for a moment. A jam lasts 18 seconds."
          : v.clue) +
        "</p>" +
        labels
          .map(
            ([k, n]) =>
              '<button class=mode data-pick="' + k + '">' + n + "</button>",
          )
          .join("") +
        "<button class=sub id=resume>Cancel</button>",
    );
    modal.querySelectorAll("[data-pick]").forEach(
      (b) =>
        (b.onclick = () => {
          const k = +b.dataset.pick;
          send(v.mode==="shift"?(k===-1?"blackout":"jam"):v.spy ? "trap" : "vote", v.spy ? { site: k } : { id: k });
          modal.close();
        }),
    );
  };
}
function popup(html) {
  clearKeys();
  modal.innerHTML = html;
  if (local) {
    pausedAt = clock();
    engine(null, false);
  }
  modal.showModal();
  $("#resume").onclick = () => modal.close();
}
modal.onclose = () => {
  if (pausedAt) {
    baseTime += clock() - pausedAt;
    pausedAt = 0;
  }
  clearKeys();
};
function drawFullMap(v, c, o, path) {
  const free = v.mode === "roam" || v.mode === "crew";
  const target = chart($("#atlas"), v, c, o, path, true, 0);
  if (v.mode === "crew") {
    let calls = v.cars
      .filter((p) => p.pin >= 0 && !(v.crew & (1 << p.pin)))
      .map((p) => p.name + " → " + cities[v.city].spots[p.pin]);
    if (calls.length)
      set("#legend", "Tap to call a stop • " + calls.join("  /  "));
  }
  if (free)
    $("#atlas").onclick = (e) => {
      const spot = target(e);
      if ((v.crew | c.mask) & (1 << spot.q)) {
        set("#legend", spot.name + " already visited. Choose an unlit stop.");
        return;
      }
      marked = spot.q;
      modal.close();
      toast("Route set · " + spot.name);
    };
}
$("#follow").onclick = () => {
  follow++;
};
$("#map").onclick = () => {
  if(game.classList.contains("jammed"))return;
  if (!state || !active) return;
  const c = perspective(state),
    { o, path } = navigation(state, c);
  const free = state.mode === "roam" || state.mode === "crew";
  popup(
    "<small>" +
      cities[state.city].name +
      " · " +
      names[state.mode] +
      '</small><canvas id=atlas width=690 height=690 aria-label="City street map"></canvas><p id=legend>' +
      (free
        ? "Tap a stop to set your route. Teal stops are complete."
        : "Gold marks your route. Teal stops are complete.") +
      (!local ? " The clock is running." : "") +
      "</p><button class=hot id=resume>Close map</button>",
  );
  drawFullMap(state, c, o, path);
};
$("#quit").onclick = () => {
  const v = state;
  if (!active) return;
  popup(
    "<small>" +
      cities[v.city].name +
      " · " +
      names[v.mode] +
      "</small><h2>" +
      (local ? "Paused" : "Game menu") +
      "</h2>" +
      (!local ? "<p>The room clock is still running.</p>" : "") +
      '<button class=hot id=resume>Resume</button><div class="row controls"><button id=center>Unstick</button><button id=audioToggle>Sound ' +
      (audible ? "off" : "on") +
      "</button></div>" +
      (v.mode==="shift"?"<p>"+script(v.variant)[0]+" · Job "+v.round+(local?"":" · Room "+v.code)+"<br>Bonus · "+bonuses[bonus(v.variant)]+"</p>"+(!v.watch&&!me(v).done?"<button class=small id=pass>File early · Keep cleared stops</button>":""):local
        ? '<div class="row controls"><button id=restart>Restart</button><button id=pick>Change city</button></div>'
        : "") +
      '<select aria-label="In-game graphics" id=ingfx><option value=auto>Auto graphics</option><option value=lite>Performance</option><option value=high>High detail</option></select><button class=sub id=leave>Leave game</button><details><summary>Controls</summary>' +
      instructions +
      desktop +
      "</details>",
  );
  $("#ingfx").value = localStorage.quality || "auto";
  $("#ingfx").onchange = () => {
    localStorage.quality = $("#ingfx").value;
    prepare(v.city,v.variant);
  };
  $("#center").onclick = () => {
    modal.close();
    setTimeout(() => event("reset"), 60);
  };
  $("#audioToggle").onclick = () => {
    $("#sound").click();
    set("#audioToggle", "Sound " + (audible ? "off" : "on"));
  };
  if($("#pass"))$("#pass").onclick=()=>{
    modal.close();
    if(soloRoom)finishSolo();
    else send("pass");
  };
  if (local&&v.mode!=="shift") {
    $("#restart").onclick = () => {
      stop();
      begin(v.mode, v.city);
    };
    $("#pick").onclick = () => {
      stop();
      chapters(v.mode);
    };
  }
  $("#leave").onclick = exit;
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && active && local && !modal.open) $("#quit").click();
});
let soloRoom, soloTimer, lastBoard="", lastStamp;
const saveKey="nightShift1";
function readSave(){
  try{
    const s=JSON.parse(localStorage.getItem(saveKey));
    if(!s||![s.round,s.xp,s.streak,s.offer.city,s.offer.variant].every(n=>Number.isSafeInteger(n)&&n>=0)||
      s.offer.city>=cities.length||s.offer.variant<100||!jobs[s.offer.variant%100]||
      !Array.isArray(s.deck)||s.deck.length>jobs.length||!s.deck.every(n=>Number.isInteger(n)&&jobs[n]))return;
    return s;
  }catch{}
}
function startSolo(){
  local=true;
  id=1;
  code="";
  lastBoard="";
  const p={name:"YOU",paint:livery,id,s:true};
  soloRoom={solo:true,phase:"lobby",mode:"shift",host:p,ps:[p],base:chosen};
  startShift(soloRoom,readSave());
  clearInterval(soloTimer);
  lastStamp=clock();
  soloTimer=setInterval(()=>{
    const now=clock();
    if(document.hidden||active||modal.open||!soloRoom){lastStamp=now;return;}
    const ticks=Math.min(10, Math.floor((now-lastStamp)/50));
    lastStamp+=ticks*50;
    for(let i=0;i<ticks;i++){
      const phase=soloRoom.phase;
      tickShift(soloRoom);
      if(phase!==soloRoom.phase){syncSolo();return;}
    }
    if($("#jobClock"))set("#jobClock",Math.ceil(soloRoom.pause/20)+"s");
  },100);
  syncSolo();
}
function syncSolo(){
  const r=soloRoom,p=r.ps[0];
  const v=viewShift(r,p);
  if(r.phase==="briefing" || r.phase==="payday"){
    const next=r.phase==="payday";
    const offer=next?r.offers[winner(r)]:{city:r.city,variant:r.variant};
    const k=offer.variant%100;
    const deck=[k,...r.deck.filter(j=>j!==k)];
    try{localStorage.setItem(saveKey,JSON.stringify({offer,deck,round:r.round-(next?0:1),xp:p.xp,streak:p.streak}));}catch{toast("Could not save on this device");}
  }
  lastStamp=clock();
  receive(v);
}
function finishSolo(){
  const r=soloRoom;
  r.ps[0].car=predicted;
  r.tick=simTick;
  meeting(r);
  syncSolo();
}
function shiftUI(v){
  const key=v.round+v.phase+v.variant;
  const scroll=key===lastBoard?main.firstElementChild?.scrollTop||0:0;
  lastBoard=key;
  show(dispatch(v,id,local),"dispatch compact "+v.phase);
  if(main.firstElementChild)main.firstElementChild.scrollTop=scroll;
  if($("#jobClock"))set("#jobClock",Math.ceil(v.pause)+"s");
  for(const b of main.querySelectorAll("[data-shift]"))b.onclick=()=>{
    const cmd=b.dataset.shift;
    if(cmd==="leave"){
      if(local&&v.phase==="meeting")send("accuse",{id:0});
      exit();
    }else send(cmd,cmd==="choose"?{index:Number(b.dataset.id)}:{id:Number(b.dataset.id)});
  };
}
bindInput(() => active && !modal.open, toast);
home();
if (code && reconnectKey) connect(code);
