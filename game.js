// ===== CONFIG (tweak these to change the game) =====
// Phones and tablets (touch-only screens) play a shorter sheet and have their own leaderboard
const IS_MOBILE = matchMedia("(pointer: coarse)").matches;
const PLATFORM = IS_MOBILE ? "mobile" : "desktop";
const ROW_COUNT = IS_MOBILE ? 35 : 100; // rows on the sheet
const DELETE_SHARE = 0.6;      // share of rows that need ticking (Deviant rows)
const PENALTY_SECONDS = 2;     // added instantly for every wrong tick/untick
const LEADERBOARD_SIZE = 10;

// Shared online leaderboard (Supabase). The publishable key is meant to be public:
// the database only lets visitors read scores and add new ones.
const SCORES_URL = "https://zrpbttvjrjkxdfbutqep.supabase.co/rest/v1/scores";
const SCORES_KEY = "sb_publishable_ZY1aedPbJKzMbCgsGNm_jg_PCOFJH1j";

const STOCKS = [
  "AAPL", "AMZN", "MSFT", "GOOGL", "META", "NVDA", "TSLA", "NFLX", "ADBE", "INTC",
  "CSCO", "PEP", "COST", "AMD", "QCOM", "SBUX", "PYPL", "AVGO", "TXN", "AMGN",
  "GILD", "BKNG", "MDLZ", "ADP", "ISRG",
];

const TEAM = [
  "Sadler", "Araceli", "Melissa", "Malissa", "Amy", "Bruce", "Broen", "Christian",
  "Jono", "Amelia", "Jean", "Hayden", "Mia", "Jared", "Jarid", "Ashley",
  "Monika", "James", "Taylor", "Dan", "Paetra", "Tom", "ChrisB", "ChrisM",
  "Ned", "AndrewR", "AndrewH", "David", "Ron", "Rachel", "Tammy", "Myle",
  "Kian", "Sage", "Kai", "Lily", "Chelle", "Michael", "Stephanie", "Iris",
  "Gabe", "Alejandra", "Ian",
];

// ===== HELPERS =====
const $ = (id) => document.getElementById(id);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randDigits = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
const randLetters = (n) =>
  Array.from({ length: n }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join("");

function formatTime(ms) {
  const totalTenths = Math.floor(ms / 100);
  const mins = Math.floor(totalTenths / 600);
  const secs = Math.floor((totalTenths % 600) / 10);
  const tenths = totalTenths % 10;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

// ===== STATE =====
const state = {
  name: "",
  rows: [],
  startTime: 0,
  penaltyMs: 0,
  mistakes: 0,
  over: false,
  timerId: null,
  cursor: 0, // row selected with the arrow keys
};

// ===== ROW GENERATION =====
function makeRows() {
  // exactly DELETE_SHARE of the rows are Deviant rows (to tick); the rest are ZZ rows
  const deleteCount = Math.round(ROW_COUNT * DELETE_SHARE);
  // the last row is always a Deviant row (ticking it ends the round), so shuffle the rest
  const pattern = [
    ...Array(deleteCount - 1).fill(true),
    ...Array(ROW_COUNT - deleteCount).fill(false),
  ];
  for (let i = pattern.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pattern[i], pattern[j]] = [pattern[j], pattern[i]];
  }
  pattern.push(true);

  return pattern.map((shouldDelete) => ({
    stock: pick(STOCKS),
    star: pick(TEAM) + randDigits(4), // e.g. Araceli5337
    // Deviant######## rows get deleted; ZZ rows stay
    deviant: shouldDelete ? "Deviant" + randDigits(8) : "ZZ" + randLetters(6),
    shouldDelete,
  }));
}

function renderSheet() {
  const body = $("sheet-body");
  body.innerHTML = "";
  state.rows.forEach((row, i) => {
    const tr = document.createElement("tr");

    const num = document.createElement("td");
    num.textContent = i + 2; // row 1 is the header, like Excel

    const cbCell = document.createElement("td");
    cbCell.className = "cb-cell";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "pix-check";
    cb.setAttribute("aria-label", `Delete row ${i + 2}`);
    cb.addEventListener("change", () => {
      // judge the row the moment it changes
      const isWrong = cb.checked !== row.shouldDelete;
      tr.classList.remove("wrong");
      void tr.offsetWidth; // restart the shake if it was already red
      tr.classList.toggle("wrong", isWrong);
      feedGerm(isWrong);
      $("formula-text").textContent =
        `=DELETE(${row.deviant}) → ${cb.checked ? "TRUE" : "FALSE"}` + (isWrong ? "  ✖ WRONG" : "  ✔");
      if (isWrong) addPenalty();
      // ticking the last row (always a Deviant row) stops the clock
      if (i === state.rows.length - 1 && cb.checked) finishGame();
    });
    cb.tabIndex = -1; // arrow keys + Enter drive the sheet instead of Tab
    cbCell.appendChild(cb);
    // tapping anywhere in the Delete? cell ticks the box (bigger target on phones)
    cbCell.addEventListener("click", (e) => {
      if (e.target === cb || cb.disabled) return;
      cb.checked = !cb.checked;
      cb.dispatchEvent(new Event("change"));
    });

    const cells = [row.stock, row.star, row.deviant].map((text) => {
      const td = document.createElement("td");
      td.textContent = text;
      return td;
    });

    tr.addEventListener("click", () => setCursor(i));

    tr.append(num, cbCell, ...cells);
    row.el = tr;
    row.cb = cb;
    body.appendChild(tr);
  });
  setCursor(0);
}

// ===== KEYBOARD CURSOR =====
function setCursor(i) {
  const prev = state.rows[state.cursor];
  if (prev) prev.el.classList.remove("cursor");
  state.cursor = Math.max(0, Math.min(state.rows.length - 1, i));
  const row = state.rows[state.cursor];
  row.el.classList.add("cursor");
  row.el.scrollIntoView({ block: "nearest" });
  $("name-box").textContent = `A${state.cursor + 2}`; // like Excel's Name Box
}

function toggleCursorRow() {
  const cb = state.rows[state.cursor].cb;
  cb.checked = !cb.checked;
  cb.dispatchEvent(new Event("change"));
}

function onSheetKey(e) {
  // the name box's Enter starts the game; don't let that same press tick row 1
  if ($("screen-game").hidden || state.over || e.target.id === "player-name") return;
  if (e.key === "ArrowDown") setCursor(state.cursor + 1);
  else if (e.key === "ArrowUp") setCursor(state.cursor - 1);
  else if (e.key === "Enter") toggleCursorRow();
  else return;
  e.preventDefault(); // stop the page scrolling / buttons firing
}

// ===== TIMER =====
function elapsedMs() {
  return performance.now() - state.startTime + state.penaltyMs;
}

function tick() {
  $("hud-time").textContent = formatTime(elapsedMs());
}

// ===== SCREENS =====
function show(screen) {
  ["start", "game", "result"].forEach((s) => ($(`screen-${s}`).hidden = s !== screen));
}

function startGame() {
  const name = $("player-name").value.trim().toUpperCase();
  if (!name) {
    $("name-error").hidden = false;
    return;
  }
  $("name-error").hidden = true;

  state.name = name;
  state.rows = makeRows();
  state.penaltyMs = 0;
  state.mistakes = 0;
  state.over = false;
  germ.target = 1; // fresh round, normal-sized germ

  renderSheet();
  $("hud-name").textContent = name;
  $("hud-penalty").textContent = "+0s";
  $("formula-text").textContent = "Tick the Deviant rows for deletion…";
  show("game");
  document.activeElement.blur(); // so Enter toggles rows, not the START button

  state.startTime = performance.now();
  clearInterval(state.timerId);
  state.timerId = setInterval(tick, 100);
  tick();
}

function addPenalty() {
  state.mistakes++;
  state.penaltyMs += PENALTY_SECONDS * 1000;
  $("hud-penalty").textContent = `+${state.penaltyMs / 1000}s`;
  popPenalty(PENALTY_SECONDS);
  tick();
}

function popPenalty(seconds) {
  const pop = $("penalty-pop");
  $("penalty-text").textContent = `+${seconds}s!`;
  pop.hidden = false;
  clearTimeout(popPenalty.t);
  popPenalty.t = setTimeout(() => (pop.hidden = true), 900);
}

function finishGame() {
  clearInterval(state.timerId);
  state.over = true;
  const timeMs = Math.round(elapsedMs());
  tick();

  // anything left wrong stays wrong: mark it red and lock the sheet
  let wrongLeft = 0;
  state.rows.forEach((row) => {
    const isWrong = row.cb.checked !== row.shouldDelete;
    row.el.classList.toggle("wrong", isWrong);
    row.cb.disabled = true;
    if (isWrong) wrongLeft++;
  });
  const accuracy = Math.round(((ROW_COUNT - wrongLeft) / ROW_COUNT) * 100);

  $("formula-text").textContent = wrongLeft
    ? `TIME! ${wrongLeft} row${wrongLeft > 1 ? "s" : ""} left wrong.`
    : "TIME! Every row is right.";
  $("res-title").textContent = wrongLeft ? "SHEET SUBMITTED" : "SHEET CLEARED!";
  $("res-time").textContent = formatTime(timeMs);
  $("res-accuracy").textContent = `${accuracy}%`;
  $("res-mistakes").textContent = state.mistakes;

  $("res-rank").textContent = "Saving…";
  saveScore({ name: state.name, time_ms: timeMs, accuracy, mistakes: state.mistakes, platform: PLATFORM });
  // pause on the sheet so the player can see what was left wrong
  setTimeout(() => show("result"), wrongLeft ? 1800 : 700);
}

// ===== LEADERBOARD (shared online) =====
// highest accuracy wins; among equal accuracy, fastest time wins
const RANK_ORDER = "accuracy.desc,time_ms.asc,created_at.asc";

function api(query = "", options = {}) {
  return fetch(SCORES_URL + query, {
    ...options,
    headers: { apikey: SCORES_KEY, "Content-Type": "application/json", ...options.headers },
  }).then((res) => {
    if (!res.ok) throw new Error(`Leaderboard error ${res.status}`);
    return res;
  });
}

async function saveScore(score) {
  try {
    const res = await api("", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(score),
    });
    const [saved] = await res.json();

    // rank = 1 + how many scores beat this one
    const better = `or=(accuracy.gt.${saved.accuracy},and(accuracy.eq.${saved.accuracy},time_ms.lt.${saved.time_ms}))`;
    const countRes = await api(`?select=id&platform=eq.${PLATFORM}&${better}`, { method: "HEAD", headers: { Prefer: "count=exact" } });
    const total = countRes.headers.get("content-range")?.split("/")[1];
    $("res-rank").textContent = total ? `#${Number(total) + 1} on ${PLATFORM}` : "—";

    selectBoard(PLATFORM);
    renderLeaderboard(saved.id);
  } catch {
    $("res-rank").textContent = "Not saved (offline?)";
  }
}

let board = PLATFORM; // which leaderboard tab is showing

function selectBoard(platform) {
  board = platform;
  document.querySelectorAll(".tab").forEach((t) => t.setAttribute("aria-selected", t.dataset.board === board));
}

async function renderLeaderboard(highlightId) {
  const showing = board;
  let scores;
  try {
    const res = await api(
      `?select=id,name,accuracy,time_ms&platform=eq.${showing}&order=${RANK_ORDER}&limit=${LEADERBOARD_SIZE}`,
    );
    scores = await res.json();
    if (showing !== board) return; // player switched tabs while this was loading
  } catch {
    return showLeaderboardMessage("Couldn't reach the leaderboard. Try Refresh.");
  }
  if (!scores.length) return showLeaderboardMessage("NO SCORES YET");

  const body = $("lb-body");
  body.innerHTML = "";
  scores.forEach((s, i) => {
    const tr = document.createElement("tr");
    if (s.id === highlightId) tr.className = "me";
    [i + 1, s.name, `${s.accuracy}%`, formatTime(s.time_ms)].forEach((val) => {
      const td = document.createElement("td");
      td.textContent = val; // textContent keeps player names from injecting HTML
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });
}

function showLeaderboardMessage(text) {
  const body = $("lb-body");
  body.innerHTML = "";
  const tr = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = 4;
  td.className = "empty";
  td.textContent = text;
  tr.appendChild(td);
  body.appendChild(tr);
}

// ===== WIRE UP =====
$("btn-start").addEventListener("click", startGame);
$("player-name").addEventListener("keydown", (e) => e.key === "Enter" && startGame());
document.addEventListener("keydown", onSheetKey);
$("btn-again").addEventListener("click", () => {
  show("start");
  $("player-name").focus();
});
$("btn-refresh").addEventListener("click", () => renderLeaderboard());
document.querySelectorAll(".tab").forEach((tab) =>
  tab.addEventListener("click", () => {
    selectBoard(tab.dataset.board);
    showLeaderboardMessage("Loading…");
    renderLeaderboard();
  }),
);
selectBoard(PLATFORM);

showLeaderboardMessage("Loading…");
renderLeaderboard();
// keep the board fresh while people are on the start screen
setInterval(() => !$("screen-start").hidden && renderLeaderboard(), 30000);

// ===== TASKBAR CLOCK (decoration) =====
function updateClock() {
  $("tray-clock").textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
updateClock();
setInterval(updateClock, 10000);

// ===== WANDERING AMOEBA (decoration) =====
// Grows with every wrong tick, shrinks with every right one.
const GERM_W = 46, GERM_H = 38;      // base size in px (matches .germ in style.css)
const GERM_GROW = 1.3;                // size multiplier per wrong answer
const GERM_MIN = 0.4, GERM_MAX = 6;   // size limits
const germ = { scale: 1, target: 1 };

function feedGerm(isWrong) {
  germ.target = Math.max(GERM_MIN, Math.min(GERM_MAX, germ.target * (isWrong ? GERM_GROW : 1 / GERM_GROW)));
  const el = $("germ");
  el.classList.remove("gulp", "shrink");
  void el.offsetWidth; // restart the flash animation
  el.classList.add(isWrong ? "gulp" : "shrink");
}

(function wanderGerm() {
  const el = $("germ");
  const SPEED = 45; // pixels per second
  let x = Math.random() * (innerWidth - GERM_W);
  let y = Math.random() * (innerHeight - GERM_H);
  let angle = Math.random() * Math.PI * 2;
  let last = performance.now();

  function step(now) {
    const dt = Math.min((now - last) / 1000, 0.1); // cap jumps after tab switches
    last = now;

    // ease the drawn size toward the target size
    germ.scale += (germ.target - germ.scale) * Math.min(1, dt * 6);

    angle += (Math.random() - 0.5) * 4 * dt; // gentle random turning
    x += Math.cos(angle) * SPEED * dt;
    y += Math.sin(angle) * SPEED * dt;

    // bounce off the screen edges (using the current, scaled size)
    const maxX = Math.max(0, innerWidth - GERM_W * germ.scale);
    const maxY = Math.max(0, innerHeight - GERM_H * germ.scale);
    if (x < 0 || x > maxX) { angle = Math.PI - angle; x = Math.max(0, Math.min(maxX, x)); }
    if (y < 0 || y > maxY) { angle = -angle; y = Math.max(0, Math.min(maxY, y)); }

    el.classList.toggle("left", Math.cos(angle) < 0);
    // whole pixels keep it looking 8-bit
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${germ.scale.toFixed(3)})`;
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
})();
