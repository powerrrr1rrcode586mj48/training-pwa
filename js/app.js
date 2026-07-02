// アプリの起動処理

import { initCalendarState, renderCalendar, goToPrevMonth, goToNextMonth } from "./calendar.js";
import { renderExerciseManage } from "./exercises.js";
import { openDayDetail } from "./records.js";
import { initTimer } from "./timer.js";
import { showScreen } from "./screens.js";

function init() {
  initCalendarState();
  renderCalendar();
  initTimer();

  document.getElementById("prev-month-btn").addEventListener("click", goToPrevMonth);
  document.getElementById("next-month-btn").addEventListener("click", goToNextMonth);

  document.getElementById("calendar-grid").addEventListener("click", (e) => {
    const cell = e.target.closest(".calendar-cell");
    if (!cell) return;
    openDayDetail(cell.dataset.dateKey);
  });

  document.getElementById("manage-exercises-btn").addEventListener("click", () => {
    renderExerciseManage();
    showScreen("screen-exercise-manage");
  });

  document.querySelectorAll(".back-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      showScreen(btn.dataset.target);
    });
  });
}

document.addEventListener("DOMContentLoaded", init);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((err) => {
      console.error("Service Workerの登録に失敗しました", err);
    });
  });
}
