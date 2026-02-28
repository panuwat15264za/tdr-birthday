const $ = (q) => document.querySelector(q);

const screens = {
  landing: $("#landing"),
  card: $("#card"),
};

const bgm = $("#bgm");

const landingTitle = $("#landingTitle");
const landingSub = $("#landingSub");
const holdHint = $("#holdHint");
const skipBtn = $("#skipBtn");

const cakeStage = $("#cakeStage");
const cake = $("#cake");
const candlesWrap = $("#candles");
const candleMeta = $("#candleMeta");

const holdRing = $("#holdRing");
const ringFg = $(".ringFg");

const warp = $("#warp");

const cardFront = $("#cardFront");
const cardInside = $("#cardInside");
const openCardBtn = $("#openCardBtn");
const cardFrontText = $("#cardFrontText");
const cardHeading = $("#cardHeading");
const cardText = $("#cardText");
const replayTyping = $("#replayTyping");
const backToLanding = $("#backToLanding");

const toCardBtn = $("#toCardBtn");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let audioUnlocked = false;

let hapticsOK = false;
let hapticsBlocked = false;

function enableHapticsFromGesture() {
  hapticsOK = true;
}

function haptic(ms = 12) {
  if (!hapticsOK || hapticsBlocked) return;

  const fn = navigator.vibrate;
  if (typeof fn !== "function") {
    hapticsBlocked = true;
    return;
  }

  // ถ้าโดนบล็อก ส่วนใหญ่จะ return false
  const ok = fn.call(navigator, ms);
  if (ok === false) {
    hapticsBlocked = true; // ปิดถาวร ไม่เรียกอีก -> ไม่เตือนรัว
  }
}

// ===== Screen router =====
function showScreen(name) {
  Object.entries(screens).forEach(([k, el]) => {
    if (!el) return;
    el.classList.toggle("hidden", k !== name);
  });
  window.scrollTo({ top: 0, behavior: "instant" });
}

// ===== Audio autoplay handling =====
async function tryAutoplayMusic() {
  try {
    await bgm.play();
    audioUnlocked = true;
  } catch {
    audioUnlocked = false;
  }
}

async function unlockAudioOnce() {
  if (audioUnlocked) return;
  try {
    await bgm.play();
    audioUnlocked = true;
  } catch {}
}

// ===== Typing =====
let typingAbort = null;

function typeText(el, fullText, speed = 22, delay = 120) {
  if (!el) return Promise.resolve();

  if (typingAbort) typingAbort.abort();
  typingAbort = new AbortController();
  const { signal } = typingAbort;

  return new Promise((resolve) => {
    el.textContent = "";
    el.classList.remove("done");

    let i = 0;
    const tick = () => {
      if (signal.aborted) return;

      el.textContent = fullText.slice(0, i);
      i++;

      if (i <= fullText.length) {
        setTimeout(tick, speed);
      } else {
        el.classList.add("done");
        resolve();
      }
    };

    setTimeout(tick, delay);
  });
}

// ===== Candle system =====
let totalCandles = 3;
let litCount = 0;

function buildCandles(n) {
  candlesWrap.innerHTML = "";
  for (let i = 0; i < n; i++) {
    const c = document.createElement("div");
    c.className = "candle";
    c.innerHTML = `
      <div class="flame" aria-hidden="true"></div>
      <div class="candleWick" aria-hidden="true"></div>
      <div class="candleBody" aria-hidden="true"></div>
    `;
    candlesWrap.appendChild(c);
  }
  updateCandleMeta();
}

function updateCandleMeta() {
  candleMeta.textContent = `${litCount}/${totalCandles}`;
}

function lightNextCandle() {
  const candles = [...candlesWrap.querySelectorAll(".candle")];
  const next = candles.find((x) => !x.classList.contains("lit"));
  if (!next) return false;

  next.classList.add("lit");
  litCount++;
  updateCandleMeta();

  // tiny haptic
  // haptic(12);
  return true;
}

function setUnlockedUI(on) {
  cakeStage.classList.toggle("unlocked", on);
  toCardBtn?.classList.toggle("hidden", !on);

  if (on) {
    holdHint.textContent = "แฮปปี้เบิร์ดเดย์ น้าที่รัก 🎉";
  } else {
    holdHint.textContent = CONFIG.landing.holdHint;
  }
}

// ===== Press & Hold =====
let holding = false;
let holdStart = 0;
let rafId = 0;

const RING_CIRC = 276; // matches stroke-dasharray
function setRingProgress(p) {
  const clamped = Math.max(0, Math.min(1, p));
  const offset = RING_CIRC * (1 - clamped);
  ringFg.style.strokeDashoffset = String(offset);
}

function holdBegin() {
  if (litCount >= totalCandles) return;

  holding = true;
  holdStart = performance.now();
  holdRing.classList.add("on");
  setRingProgress(0);

  rafId = requestAnimationFrame(holdLoop);
}

function holdEnd() {
  holding = false;
  cancelAnimationFrame(rafId);
  holdRing.classList.remove("on");
  setRingProgress(0);
}

async function holdLoop(now) {
  if (!holding) return;

  const ms = CONFIG.landing.holdToLightMs ?? 900;
  const elapsed = now - holdStart;
  const p = elapsed / ms;

  setRingProgress(p);

  if (p >= 1) {
    // complete one candle
    holdStart = performance.now();
    setRingProgress(0);

    const did = lightNextCandle();
    if (!did) {
      holdEnd();
      return;
    }

    // when all lit -> keep flames + show button
    if (litCount >= totalCandles) {
      holdEnd();
      setUnlockedUI(true);
      return;
    }
  }

  rafId = requestAnimationFrame(holdLoop);
}

// ===== Warp transition =====
async function triggerWarpToCard() {
  warp.classList.remove("hidden");
  warp.classList.add("on");
  await sleep(680);
  warp.classList.remove("on");
  warp.classList.add("hidden");

  // go card screen (front closed)
  showScreen("card");
}

// ===== Card open =====
function resetCardUI() {
  cardFront.classList.remove("hidden");
  cardInside.classList.add("hidden");
  cardText.textContent = "";
  cardText.classList.remove("done");
}

async function openCard() {
  cardFront.classList.add("hidden");
  cardInside.classList.remove("hidden");
  await typeText(cardText, CONFIG.card.text, 22, 120);
}

// ===== Init =====
function initContent() {
  // landing
  landingTitle.textContent = CONFIG.landing.title;
  landingSub.textContent = CONFIG.landing.subtitle;
  holdHint.textContent = CONFIG.landing.holdHint;

  // music
  bgm.src = CONFIG.music.src;
  bgm.src = CONFIG.music.src;
  bgm.volume = CONFIG.music.startVolume; // จะ fix ไว้ค่าเดียว

  // candles
  totalCandles = Number(CONFIG.landing.candles ?? 3);
  litCount = 0;
  buildCandles(totalCandles);
  setUnlockedUI(false);

  // card
  cardFrontText.textContent = CONFIG.card.frontText;
  cardHeading.textContent = CONFIG.card.heading;
  resetCardUI();
}

window.addEventListener("load", async () => {
  initContent();
  showScreen("landing");
  await tryAutoplayMusic();
});

// unlock audio on first gestures
["pointerdown", "touchstart", "click"].forEach((evt) => {
  window.addEventListener(
    evt,
    () => {
      enableHapticsFromGesture();
    },
    { passive: true, once: true },
  );
});

// Press & hold events (cake area)
cakeStage?.addEventListener("pointerdown", async (e) => {
  enableHapticsFromGesture(); // ✅ ยืนยันว่า gesture เกิดแล้ว
  await unlockAudioOnce();

  // only respond when pressing inside cake (or stage)
  e.preventDefault();
  if (e.pointerType === "mouse" && e.button !== 0) return;

  cakeStage.setPointerCapture?.(e.pointerId);
  holdBegin();
});

cakeStage?.addEventListener("pointerup", (e) => {
  e.preventDefault();
  holdEnd();
});

cakeStage?.addEventListener("pointercancel", () => holdEnd());
cakeStage?.addEventListener("pointerleave", () => {
  // for mouse only, don't accidentally stop on touch
  // optional: keep holding even if leave; but UX nicer to stop on mouse
});

// Buttons
skipBtn?.addEventListener("click", async () => {
  await unlockAudioOnce();
  showScreen("card");
});

openCardBtn?.addEventListener("click", async () => {
  await unlockAudioOnce();
  await openCard();
});

replayTyping?.addEventListener("click", async () => {
  await unlockAudioOnce();
  if (typingAbort) typingAbort.abort();
  cardText.textContent = "";
  cardText.classList.remove("done");
  await typeText(cardText, CONFIG.card.text, 22, 120);
});

toCardBtn?.addEventListener("click", async () => {
  await unlockAudioOnce();

  // ถ้าอยากมี warp ตอนกดปุ่ม ค่อยเปิด 2 บรรทัดนี้
  // await triggerWarpToCard();
  // return;

  showScreen("card");
});

backToLanding?.addEventListener("click", () => {
  // reset everything for replay
  litCount = 0;
  buildCandles(totalCandles);
  resetCardUI();
  showScreen("landing");
  setUnlockedUI(false);
});
