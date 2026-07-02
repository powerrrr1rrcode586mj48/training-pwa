// 日付ごとのフリーメモ(食事内容など)の読み書きを担当するファイル

import { getDayNotes, saveDayNotes } from "./storage.js";

export function buildDayNotesSection(dateKey) {
  const dayNotes = getDayNotes();
  const note = dayNotes[dateKey] || { memo: "" };

  const section = document.createElement("section");
  section.className = "day-notes";

  const memoLabel = document.createElement("label");
  memoLabel.className = "day-notes-label";
  memoLabel.setAttribute("for", "day-memo-textarea");
  memoLabel.textContent = "メモ";
  section.appendChild(memoLabel);

  const memoTextarea = document.createElement("textarea");
  memoTextarea.id = "day-memo-textarea";
  memoTextarea.className = "day-memo-textarea";
  memoTextarea.value = note.memo || "";
  memoTextarea.addEventListener("input", () => {
    updateDayNote(dateKey, "memo", memoTextarea.value);
  });
  section.appendChild(memoTextarea);

  return section;
}

function updateDayNote(dateKey, field, value) {
  const dayNotes = getDayNotes();
  if (!dayNotes[dateKey]) dayNotes[dateKey] = { memo: "" };
  dayNotes[dateKey][field] = value;
  saveDayNotes(dayNotes);
}
