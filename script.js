
// ==========================================
// MIND MASTER - SMART CLICK TO MERGE
// ==========================================

const SIZE = 5;
const TOTAL_LEVELS = 50;

const $ = id => document.getElementById(id);

const TARGETS = Array.from(
  { length: TOTAL_LEVELS },
  (_, i) => 16 * 2 ** (i % 10)
);

let cells = [];
let level = 1;
let hits = 0;
const roundFor = n => Math.ceil(n / 10);

let score = 0;
let selected = null;
let nextNumber = 2;

const memory = new Map();
let temporary = false;
const prefs = {
  getItem(key) {
    if (memory.has(key)) return memory.get(key);
    try { return window.localStorage.getItem(key); }
    catch { temporary = true; return null; }
  },
  setItem(key,value) {
    memory.set(key,value);
    try { window.localStorage.setItem(key,value); }
    catch { temporary = true; }
  }
};
let best = Number(prefs.getItem("mmBest") || 0);

let unlocked = Math.max(
  1,
  Math.min(
    TOTAL_LEVELS,
    Number(prefs.getItem("mmUnlocked") || 1)
  )
);

let completed = [];

try {
  const savedCompleted = JSON.parse(
    prefs.getItem("mmCompleted") || "[]"
  );

  completed = Array.isArray(savedCompleted)
    ? savedCompleted.filter(
        n => Number.isInteger(n) && n >= 1 && n <= TOTAL_LEVELS
      )
    : [];
} catch (error) {
  completed = [];
}

let soundOn = prefs.getItem("mmSound") === "on";
let toastTimer;
let audioContext = null;
let levelCompleting = false;

const board = $("board");

// ==========================================
// SAVE PROGRESS
// ==========================================

function saveProgress() {
  prefs.setItem("mmBest", String(best));
  prefs.setItem("mmUnlocked", String(unlocked));
  prefs.setItem("mmCompleted", JSON.stringify(completed));
}

function formatNumber(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return String(n);
}

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 1800);
}

// ==========================================
// SOUND
// ==========================================

function playSound(frequency = 500) {
  if (!soundOn) return;

  try {
    const AudioCtx =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioCtx) return;

    if (!audioContext) audioContext = new AudioCtx();

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(0.08, audioContext.currentTime);

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + 0.15
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.15);

  } catch (error) {
    console.log("Sound unavailable");
  }
}

// ==========================================
// LEVEL CELEBRATION
// ==========================================

function levelCelebration() {
  try {
    const AudioCtx =
      window.AudioContext || window.webkitAudioContext;

    if (soundOn && AudioCtx) {
      if (!audioContext) audioContext = new AudioCtx();

      if (audioContext.state === "suspended") {
        audioContext.resume();
      }

      const ctx = audioContext;
      const notes = [523.25, 659.25, 783.99, 1046.50];

      notes.forEach((frequency, index) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();

        const start = ctx.currentTime + index * 0.16;

        oscillator.type = "triangle";
        oscillator.frequency.value = frequency;

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.15, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          start + 0.35
        );

        oscillator.connect(gain);
        gain.connect(ctx.destination);

        oscillator.start(start);
        oscillator.stop(start + 0.36);
      });
    }
  } catch (error) {
    console.log("Celebration sound unavailable");
  }

  const celebration = document.createElement("div");
  celebration.id = "levelCelebration";

  celebration.innerHTML = `
    <div class="celebration-message">🎉 LEVEL COMPLETED! 🎉</div>
    <div class="celebration-balloons">🎈 🎊 🎈 🎉 🎈</div>
  `;

  Object.assign(celebration.style, {
    position: "fixed",
    inset: "0",
    zIndex: "99999",
    pointerEvents: "none",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: "rgba(0,0,0,0.35)"
  });

  celebration.querySelector(".celebration-message").style.cssText = `
    background: #ffffff;
    color: #7c3aed;
    padding: 18px 24px;
    border-radius: 18px;
    font-size: 22px;
    font-weight: 900;
    text-align: center;
    box-shadow: 0 0 30px rgba(255,255,255,0.5);
    animation: celebrationPop 0.5s ease-out;
  `;

  celebration.querySelector(".celebration-balloons").style.cssText = `
    font-size: 42px;
    margin-top: 22px;
    animation: celebrationFloat 1s ease-in-out infinite alternate;
  `;

  if (!document.getElementById("celebrationAnimationStyles")) {
    const style = document.createElement("style");
    style.id = "celebrationAnimationStyles";

    style.textContent = `
      @keyframes celebrationPop {
        0% { transform: scale(0.3); opacity: 0; }
        70% { transform: scale(1.1); }
        100% { transform: scale(1); opacity: 1; }
      }

      @keyframes celebrationFloat {
        from { transform: translateY(0) rotate(-5deg); }
        to { transform: translateY(-18px) rotate(5deg); }
      }

      .level-confetti {
        position: absolute;
        top: -20px;
        width: 10px;
        height: 16px;
        animation: confettiFall 2.5s linear forwards;
      }

      @keyframes confettiFall {
        to {
          transform: translateY(110vh) rotate(720deg);
          opacity: 0;
        }
      }
    `;

    document.head.appendChild(style);
  }

  document.getElementById("levelCelebration")?.remove();
  document.body.appendChild(celebration);

  for (let i = 0; i < 65; i++) {
    const piece = document.createElement("span");

    piece.className = "level-confetti";
    piece.style.left = Math.random() * 100 + "%";

    piece.style.backgroundColor = [
      "#ff4757",
      "#ffa502",
      "#2ed573",
      "#1e90ff",
      "#eccc68",
      "#a55eea"
    ][Math.floor(Math.random() * 6)];

    piece.style.animationDelay = Math.random() * 0.8 + "s";

    piece.style.animationDuration =
      (1.8 + Math.random() * 1.5) + "s";

    celebration.appendChild(piece);
  }

  setTimeout(() => {
    celebration.remove();
  }, 3000);
}

// ==========================================
// SMART MATCHING SYSTEM
// ==========================================

// Check whether a matching pair exists

function hasAvailableMerge() {
  const counts = {};

  cells.forEach(value => {
    if (value > 0) {
      counts[value] = (counts[value] || 0) + 1;
    }
  });

  return Object.values(counts).some(count => count >= 2);
}

// Cumulative weights: 25%, 25%, 20%, 14%, 10%, 5%, 1%.
const SPAWN_LIMITS = [25, 50, 70, 84, 94, 99, 100];

function getSafeSpawnNumber() {
  const roll = Math.random() * 100;
  return 2 ** (1 + SPAWN_LIMITS.findIndex(limit => roll < limit));
}

// ==========================================
// LEVEL SELECTION
// ==========================================

if (completed.includes(unlocked) && unlocked < TOTAL_LEVELS) unlocked++;
$("levelsBtn").onclick = backToLevels;
$("playNow").onclick = () => startLevel(unlocked);
$("homeBtn").onclick = () => {
  $("levelsScreen").hidden = true;
  $("homeScreen").hidden = false;
  window.scrollTo(0,0);
};
function renderLevels() {
  $("playNow").textContent = "▶  Play Level " + unlocked;
  $("totalDone").textContent = completed.length + " / 50 DONE";
  const grids = document.querySelectorAll("#levelGrid");

  grids.forEach(grid => {
    grid.innerHTML = "";

    for (let i = 1; i <= TOTAL_LEVELS; i++) {
      const button = document.createElement("button");

      button.className = "level-card";
      if (i % 10 === 1) {
        const heading = document.createElement("div");
        heading.className = "round";
        heading.innerHTML = "Round " + roundFor(i) + "<span>Target or higher × " + roundFor(i) + "</span>";
        grid.appendChild(heading);
      }
      button.textContent = i;
      button.setAttribute("aria-label", "Level " + i + (completed.includes(i) ? ", completed" : i > unlocked ? ", locked" : ", playable"));
      if (i === unlocked) button.classList.add("current");

      if (completed.includes(i)) {
        button.classList.add("completed");
      }

      if (i > unlocked) {
        button.classList.add("locked");
        button.disabled = true;
      }

      button.addEventListener("click", () => startLevel(i));

      grid.appendChild(button);
    }
  });

  if ($("homeBest")) {
    $("homeBest").textContent = formatNumber(best);
  }

  if ($("completedCount")) {
    $("completedCount").textContent = completed.length;
  }
}

// ==========================================
// START LEVEL
// ==========================================

function randomBlock() {
  return getSafeSpawnNumber();
}

function startLevel(n) {
  if (n > unlocked || n < 1 || n > TOTAL_LEVELS) return;

  level = n;
  hits = 0;
  $("levelsScreen").hidden = true;
  window.scrollTo(0,0);
  score = 0;
  selected = null;
  levelCompleting = false;

  cells = Array(SIZE * SIZE).fill(0);

  const startingBlocks = [
    [0, 2],
    [1, 2],
    [5, 4],
    [6, 4],
    [12, 2],
    [17, 2],
    [18, 4]
  ];

  startingBlocks.forEach(([index, value]) => {
    cells[index] = value;
  });

  nextNumber = getSafeSpawnNumber();

  if ($("homeScreen")) $("homeScreen").hidden = true;
  if ($("gameScreen")) $("gameScreen").hidden = false;
  if ($("modal")) $("modal").hidden = true;

  if ($("levelTitle")) {
    $("levelTitle").textContent = "Level " + level;
  }

  if ($("targetValue")) {
    $("targetValue").textContent = formatNumber(TARGETS[level - 1]);
  }

  renderBoard();
  updateProgress();
}

// ==========================================
// RENDER BOARD
// ==========================================

function renderBoard() {
  if (!board) return;

  board.innerHTML = "";

  cells.forEach((value, index) => {
    const tile = document.createElement("div");

    tile.className = "cell";
    tile.dataset.index = index;

    if (value === 0) {
      tile.classList.add("empty");
    } else {
      tile.textContent = formatNumber(value);

      if (value <= 512) {
        tile.classList.add("n" + value);
      } else {
        tile.classList.add("big");
      }
    }

    if (selected === index) {
      tile.classList.add("selected");
    }

    tile.addEventListener("click", () => clickTile(index));

    board.appendChild(tile);
  });

  if ($("score")) {
    $("score").textContent = formatNumber(score);
  }

  if ($("best")) {
    $("best").textContent = formatNumber(best);
  }

  if ($("nextTile")) {
    $("nextTile").textContent = formatNumber(nextNumber);
  }
}

// ==========================================
// CLICK TO MERGE
// ==========================================

function clickTile(index) {
  if (levelCompleting) return;

  if (cells[index] === 0) {
    showToast("Select a numbered block!");
    return;
  }

  if (selected === null) {
    selected = index;

    renderBoard();
    playSound(350);

    return;
  }

  if (selected === index) {
    selected = null;
    renderBoard();

    return;
  }

  const firstValue = cells[selected];
  const secondValue = cells[index];

  if (firstValue !== secondValue) {
    selected = index;

    renderBoard();

    showToast("Select another block with the same number!");

    return;
  }

  // MERGE TWO MATCHING BLOCKS

  const mergedValue = firstValue * 2;

  cells[selected] = 0;
  cells[index] = mergedValue;

  score += mergedValue;

  if (score > best) {
    best = score;
    saveProgress();
  }

  selected = null;

  playSound(650);

  renderBoard();
  updateProgress();

  showToast(
    `${formatNumber(firstValue)} + ${formatNumber(firstValue)} = ${formatNumber(mergedValue)}`
  );

  // CHECK LEVEL TARGET

  if (mergedValue >= TARGETS[level - 1]) {
    hits++;
    updateProgress();
  }
  if (hits >= roundFor(level)) {
    closeGameMenu();
    levelCompleting = true;

    setTimeout(completeLevel, 300);

    return;
  }

  // GENERATE A GUARANTEED MATCHING BLOCK

  spawnBlock();

  renderBoard();
  updateProgress();
}

// ==========================================
// SMART SPAWN BLOCK
// ==========================================

function spawnBlock() {
  const emptyCells = [];

  cells.forEach((value, index) => {
    if (value === 0) {
      emptyCells.push(index);
    }
  });

  if (emptyCells.length === 0) {
    showToast("No empty space available!");
    return false;
  }

  // Always place the preview first. If the last pair was consumed,
  // keep drawing from the same distribution until a pair exists.
  // Before a win there are at most 22 distinct powers of two in 25 slots.
  do {
    const pick = Math.floor(Math.random() * emptyCells.length);
    const [index] = emptyCells.splice(pick, 1);
    cells[index] = nextNumber;
    nextNumber = getSafeSpawnNumber();
  } while (emptyCells.length && !hasAvailableMerge());

  return true;
}

// ==========================================
// SCORE AND PROGRESS
// ==========================================

function updateProgress() {
  const target = roundFor(level);

  if ($("progressText")) {
    $("progressText").textContent =
      `${hits} / ${target}`;
  }

  if ($("progressBar")) {
    $("progressBar").style.width =
      Math.min(100, (hits / target) * 100) + "%";
  }

  if ($("score")) {
    $("score").textContent = formatNumber(score);
  }

  if ($("best")) {
    $("best").textContent = formatNumber(best);
  }
}

// ==========================================
// LEVEL COMPLETED
// ==========================================

function completeLevel() {
  if (!levelCompleting) return;

  if (!completed.includes(level)) {
    completed.push(level);
  }

  unlocked = Math.max(
    unlocked,
    Math.min(TOTAL_LEVELS, level + 1)
  );

  saveProgress();

  levelCelebration();
  renderLevels();

  if ($("modal")) $("modal").hidden = false;

  if ($("modalIcon")) $("modalIcon").textContent = "🏆";

  if ($("modalEyebrow")) {
    $("modalEyebrow").textContent = "LEVEL COMPLETED";
  }

  if ($("modalTitle")) {
    $("modalTitle").textContent = "Brilliant!";
  }

  if ($("modalText")) {
    $("modalText").textContent = "You reached the target!";
  }

  if ($("modalScore")) {
    $("modalScore").textContent = formatNumber(score);
  }

  if ($("modalStars")) {
    $("modalStars").textContent = "★ ★ ★";
  }

  if ($("modalPrimary")) {
    $("modalPrimary").textContent =
      level < TOTAL_LEVELS ? "Next Level" : "Play Again";

    $("modalPrimary").onclick = () => {
      $("modal").hidden = true;

      if (level < TOTAL_LEVELS) {
        startLevel(level + 1);
      } else {
        startLevel(1);
      }
    };
  }

  if ($("modalSecondary")) {
    $("modalSecondary").textContent = "Level Selection";
    $("modalSecondary").onclick = backToLevels;
  }
}

// ==========================================
// FULL BOARD CHECK
// ==========================================

function checkFullBoard() {
  if (cells.every(value => value !== 0)) {
    if (!hasAvailableMerge()) {
      showToast("Board full! Restart the level.");
    }
  }
}

// ==========================================
// HOME AND RESTART
// ==========================================

function backToLevels() {
  levelCompleting = false;

  if ($("modal")) $("modal").hidden = true;
  if ($("gameScreen")) $("gameScreen").hidden = true;
  $("homeScreen").hidden = true;
  $("levelsScreen").hidden = false;
  window.scrollTo(0,0);

  selected = null;

  renderLevels();
  $("levelGrid").querySelector(".current")?.scrollIntoView({block:"nearest"});
}

function restartLevel() {
  startLevel(level);
}

// ==========================================
// BUTTON EVENTS
// ==========================================

if ($("backBtn")) {
  $("backBtn").addEventListener("click", backToLevels);
}

if ($("restartBtn")) {
  $("restartBtn").addEventListener("click", restartLevel);
}

// ==========================================
// THREE-DOT MENU
// ==========================================

const menuBtn = $("menuBtn");
const gameMenu = $("gameMenu");

const soundMenuBtn = $("soundMenuBtn");
const helpMenuBtn = $("helpMenuBtn");
const progressMenuBtn = $("progressMenuBtn");
const resetMenuBtn = $("resetMenuBtn");

const panel = $("menuPanel");
const confirmReset = $("confirmReset");
const closePanel = $("panelClose");

function closeGameMenu() {
  gameMenu.classList.add("hidden");
  menuBtn.setAttribute("aria-expanded","false");
}
menuBtn.onclick = () => {
  if (levelCompleting) return;
  const opened = !gameMenu.classList.toggle("hidden");
  menuBtn.setAttribute("aria-expanded",String(opened));
};
document.addEventListener("click", e => {
  if (!menuBtn.contains(e.target) && !gameMenu.contains(e.target)) closeGameMenu();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !gameMenu.classList.contains("hidden")) {
    closeGameMenu();
    menuBtn.focus();
  }
});
function updateSoundLabel() {
  soundMenuBtn.textContent = soundOn ? "🔊 Sound: ON" : "🔇 Sound: OFF";
  soundMenuBtn.setAttribute("aria-pressed",String(soundOn));
}
soundMenuBtn.onclick = () => {
  soundOn = !soundOn;
  prefs.setItem("mmSound",soundOn ? "on" : "off");
  updateSoundLabel();
  closeGameMenu();
  if (soundOn) playSound(700);
  else if (audioContext) {
    audioContext.close().catch(()=>{});
    audioContext = null;
  }
  showToast(soundOn ? "Sound ON" : "Sound OFF");
};

function openPanel(title,body,reset=false) {
  closeGameMenu();
  $("panelTitle").textContent = title;
  $("panelBody").innerHTML = body;
  closePanel.textContent = reset ? "Cancel" : "Got it";
  confirmReset.hidden = !reset;
  panel.showModal();
  closePanel.focus();
}
closePanel.onclick = () => panel.close();
panel.onclose = () => menuBtn.focus({preventScroll:true});
helpMenuBtn.onclick = () => openPanel("How to Play", `
  <div class="example"><b>4</b> + <b>4</b> → <b>8</b></div>
  <ol><li>Tap any two tiles with the same number. They can be anywhere on the board.</li>
  <li>They merge into one tile worth twice as much. A new tile appears.</li>
  <li>Merge to reach the target or higher. Round 1 needs one such merge, Round 2 needs two, up to five in Round 5.</li></ol>
  ${$("gameScreen").hidden ? "" : "<p>Level " + level + " · Target " + formatNumber(TARGETS[level-1]) + " or higher · " + hits + "/" + roundFor(level) + " done</p>"}`);
progressMenuBtn.onclick = () => openPanel("My Progress", `
  <progress max="${TOTAL_LEVELS}" value="${completed.length}"></progress>
  <p>Completed <strong>${completed.length} / ${TOTAL_LEVELS}</strong></p>
  <p>Unlocked <strong>${unlocked} / ${TOTAL_LEVELS}</strong></p>
  <p>Best score <strong>${formatNumber(best)}</strong></p>
  ${$("gameScreen").hidden ? "" : "<p>Level " + level + " · Target merges <strong>" + hits + " / " + roundFor(level) + "</strong></p>"}
  <small>${temporary ? "Storage unavailable. Progress lasts for this session only." : "Progress is saved in this browser."}</small>`);
resetMenuBtn.onclick = () => openPanel("Reset progress?",
  "<p>This clears your current game, best score and completed levels on this device. Only Level 1 will be unlocked. This cannot be undone.</p>",true);
confirmReset.onclick = () => {
  if (!panel.open || confirmReset.hidden) return;
  panel.close();
  levelCompleting = false;
  completed = [];
  level = unlocked = 1;
  hits = score = best = 0;
  selected = null;
  cells = [];
  saveProgress();
  $("modal").hidden = $("gameScreen").hidden = $("levelsScreen").hidden = true;
  $("homeScreen").hidden = false;
  renderLevels();
  window.scrollTo(0,0);
  showToast(temporary ? "Reset for this session only" : "Progress reset");
};
renderLevels();
updateSoundLabel();
