// 日付にまつわる計算をまとめたファイル(データの保存や画面描画は行わない)

export function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayKey() {
  return formatDateKey(new Date());
}

// 指定した年月のカレンダーに並べる日付一覧(前後の月の日付を含む6週間=42マス分)を返す
// 週の始まりは月曜日とする
export function getMonthGrid(year, month) {
  const firstDay = new Date(year, month, 1);
  const jsWeekday = firstDay.getDay(); // 0=日曜,1=月曜,...6=土曜
  const mondayStartOffset = (jsWeekday + 6) % 7; // 月曜始まりに変換したオフセット
  const gridStart = new Date(year, month, 1 - mondayStartOffset);

  const days = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    days.push({
      date: d,
      dateKey: formatDateKey(d),
      inCurrentMonth: d.getMonth() === month,
    });
  }
  return days;
}

export function formatMonthTitle(year, month) {
  return `${year}年${month + 1}月`;
}

export function formatDayTitle(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  return `${y}年${m}月${d}日(${weekdays[date.getDay()]})`;
}
