// 画面切り替え(showScreen)の共通処理。app.js・records.jsの両方から使う

import { renderCalendar } from "./calendar.js";

export function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach((el) => {
    el.hidden = el.id !== screenId;
  });
  if (screenId === "screen-calendar") {
    renderCalendar(); // 記録の追加・削除内容をカレンダーの色分けに反映する
  }
}
