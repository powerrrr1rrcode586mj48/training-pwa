// インターバルタイマー(スタート/ストップ・バイブレーション/画面点滅通知)
// 他のどのファイルにも依存しない、独立性の高いモジュール

const MIN_DURATION = 30; // 秒
const MAX_DURATION = 120; // 秒
const STEP_SECONDS = 10;

let durationSeconds = 90; // 選ばれている設定時間
let remainingSeconds = durationSeconds;
let endTimestamp = null; // カウントダウンの終了予定時刻(ms)。動作中でなければnull
let intervalId = null;
let flashIntervalId = null;

let displayEl;
let timerBarEl;
let durationBtn;
let durationMenu;

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function render() {
  displayEl.textContent = formatTime(remainingSeconds);
}

function start() {
  requestNotificationPermissionIfNeeded();
  closeMenu();
  stopFlashing(); // 前回の通知点滅が残っていたら止める
  if (intervalId) clearInterval(intervalId);
  endTimestamp = Date.now() + durationSeconds * 1000; // 経過時間ではなく終了予定「時刻」を基準にする
  remainingSeconds = durationSeconds;
  render();
  durationBtn.disabled = true;
  intervalId = setInterval(tick, 1000);
}

function stop() {
  stopFlashing();
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
  endTimestamp = null;
  durationBtn.disabled = false;
  remainingSeconds = durationSeconds;
  render();
}

// 終了予定時刻との差から残り時間を計算する。バックグラウンドで多少setIntervalが
// 遅れても、時計を基準にしているのでズレが蓄積しない
function tick() {
  if (endTimestamp === null) return;
  const secondsLeft = Math.round((endTimestamp - Date.now()) / 1000);
  if (secondsLeft <= 0) {
    finishCountdown();
    return;
  }
  remainingSeconds = secondsLeft;
  render();
}

function finishCountdown() {
  clearInterval(intervalId);
  intervalId = null;
  endTimestamp = null;
  durationBtn.disabled = false;
  remainingSeconds = 0;
  render();
  notifyTimeUp();
  remainingSeconds = durationSeconds;
  render();
}

// アプリがバックグラウンドから復帰した瞬間に呼ぶ。setIntervalは背景では止まっている
// ことがあるため、復帰時に「もう終了時刻を過ぎていないか」を必ず確認する
function handleForegroundReturn() {
  if (document.visibilityState !== "visible") return;
  if (endTimestamp === null) return;
  if (Date.now() >= endTimestamp) {
    finishCountdown();
  } else {
    tick();
  }
}

function notifyTimeUp() {
  if ("vibrate" in navigator) {
    navigator.vibrate([500, 200, 500]); // iOS Safariでは無効な場合があるが、その際は無視されるだけで害はない
  }
  startFlashing();
  showBannerNotification();
}

// 初回スタート時などに一度だけ許可をリクエストする(すでに許可・拒否済みなら何もしない)
function requestNotificationPermissionIfNeeded() {
  if (!("Notification" in window)) return;
  if (Notification.permission === "default") {
    Notification.requestPermission();
  }
}

// OSの通知バナーを表示する(許可されていない場合や非対応環境では何もしない)
function showBannerNotification() {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return;
  if (Notification.permission !== "granted") return;
  navigator.serviceWorker.ready.then((registration) => {
    registration.showNotification("インターバル終了", {
      body: "次のセットを始めましょう",
      icon: "icons/icon-192.png",
      tag: "training-timer",
      renotify: true,
    });
  });
}

// ストップボタンが押される(stop()が呼ばれる)まで点滅し続ける
function startFlashing() {
  if (flashIntervalId) return;
  flashIntervalId = setInterval(() => {
    timerBarEl.classList.toggle("flash");
  }, 300);
}

function stopFlashing() {
  if (flashIntervalId) {
    clearInterval(flashIntervalId);
    flashIntervalId = null;
  }
  timerBarEl.classList.remove("flash");
}

function openMenu() {
  durationMenu.hidden = false;
  durationBtn.setAttribute("aria-expanded", "true");
}

function closeMenu() {
  durationMenu.hidden = true;
  durationBtn.setAttribute("aria-expanded", "false");
}

function toggleMenu() {
  if (durationBtn.disabled) return;
  if (durationMenu.hidden) {
    openMenu();
  } else {
    closeMenu();
  }
}

function selectDuration(seconds) {
  durationSeconds = seconds;
  remainingSeconds = seconds;
  render();
  closeMenu();
  buildDurationMenu(); // 選択中の項目のハイライトを更新するため作り直す
}

function buildDurationMenu() {
  durationMenu.innerHTML = "";
  for (let seconds = MIN_DURATION; seconds <= MAX_DURATION; seconds += STEP_SECONDS) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "duration-option";
    if (seconds === durationSeconds) btn.classList.add("is-selected");
    btn.textContent = formatTime(seconds);
    btn.addEventListener("click", () => selectDuration(seconds));
    li.appendChild(btn);
    durationMenu.appendChild(li);
  }
}

export function initTimer() {
  displayEl = document.getElementById("timer-display");
  timerBarEl = document.getElementById("timer-bar");
  durationBtn = document.getElementById("timer-duration-btn");
  durationMenu = document.getElementById("timer-duration-menu");

  buildDurationMenu();
  render();

  document.getElementById("timer-start-btn").addEventListener("click", start);
  document.getElementById("timer-stop-btn").addEventListener("click", stop);
  durationBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleMenu();
  });

  document.addEventListener("click", (e) => {
    if (!durationMenu.hidden && !e.target.closest("#timer-duration-control")) {
      closeMenu();
    }
  });

  document.addEventListener("visibilitychange", handleForegroundReturn);
  window.addEventListener("pageshow", handleForegroundReturn);
}
