// カレンダー画面の描画を担当するファイル

import { getMonthGrid, formatMonthTitle, todayKey } from "./date-utils.js";
import { getRecords } from "./storage.js";
import { BODY_PARTS } from "./body-parts.js";
import { state } from "./state.js";

let currentYear;
let currentMonth; // 0-11

export function initCalendarState() {
  const now = new Date();
  currentYear = now.getFullYear();
  currentMonth = now.getMonth();
}

export function goToPrevMonth() {
  currentMonth -= 1;
  if (currentMonth < 0) {
    currentMonth = 11;
    currentYear -= 1;
  }
  renderCalendar();
}

export function goToNextMonth() {
  currentMonth += 1;
  if (currentMonth > 11) {
    currentMonth = 0;
    currentYear += 1;
  }
  renderCalendar();
}

export function renderCalendar() {
  const titleEl = document.getElementById("calendar-title");
  const gridEl = document.getElementById("calendar-grid");
  titleEl.textContent = formatMonthTitle(currentYear, currentMonth);

  const records = getRecords();
  const days = getMonthGrid(currentYear, currentMonth);
  const todayStr = todayKey();

  gridEl.innerHTML = "";
  days.forEach((day) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "calendar-cell";
    if (!day.inCurrentMonth) cell.classList.add("is-outside");
    if (day.dateKey === todayStr) cell.classList.add("is-today");
    if (day.dateKey === state.selectedDateKey) cell.classList.add("is-selected");
    const weekday = day.date.getDay(); // 0=日曜, 6=土曜
    if (weekday === 6) cell.classList.add("is-saturday");
    if (weekday === 0) cell.classList.add("is-sunday");
    cell.dataset.dateKey = day.dateKey;

    const dayNum = document.createElement("span");
    dayNum.className = "day-number";
    dayNum.textContent = String(day.date.getDate());
    cell.appendChild(dayNum);

    const dayRecord = records[day.dateKey];
    if (dayRecord && dayRecord.bodyParts && dayRecord.bodyParts.length > 0) {
      const dotsWrap = document.createElement("span");
      dotsWrap.className = "body-part-dots";
      dayRecord.bodyParts.forEach((partId) => {
        const part = BODY_PARTS.find((b) => b.id === partId);
        const dot = document.createElement("span");
        dot.className = "body-part-dot";
        dot.style.backgroundColor = part ? part.color : "#999999";
        dotsWrap.appendChild(dot);
      });
      cell.appendChild(dotsWrap);
    }

    gridEl.appendChild(cell);
  });
}
