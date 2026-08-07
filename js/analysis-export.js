// 指定した期間の記録を、Claudeアプリなどで分析しやすいテキストファイルに書き出す

import { getRecords, getDayNotes } from "./storage.js";
import { getBodyPartLabel } from "./body-parts.js";
import { formatDateKey, formatDayTitle } from "./date-utils.js";

function formatSet(set) {
  // 有酸素は「分」、それ以外は「重量 × 回数」
  if (set.minutes !== undefined) {
    return set.minutes !== "" && set.minutes != null ? `${set.minutes}分` : "-";
  }
  const w = set.weight !== "" && set.weight != null ? `${set.weight}kg` : "-";
  const r = set.reps !== "" && set.reps != null ? `${set.reps}回` : "-";
  return `${w} × ${r}`;
}

function buildRangeText(startKey, endKey) {
  const records = getRecords();
  const dayNotes = getDayNotes();

  const dateKeys = new Set([...Object.keys(records), ...Object.keys(dayNotes)]);
  const inRange = [...dateKeys].filter((k) => k >= startKey && k <= endKey).sort();

  const lines = [`# トレーニング記録 (${startKey} 〜 ${endKey})`, ""];
  let hasAny = false;

  inRange.forEach((dateKey) => {
    const day = records[dateKey];
    const note = dayNotes[dateKey];
    const exercises = day && day.exercises ? day.exercises.filter((e) => (e.sets || []).length > 0) : [];
    const hasMemo = note && note.memo && note.memo.trim() !== "";
    if (exercises.length === 0 && !hasMemo) return;

    hasAny = true;
    lines.push(`## ${formatDayTitle(dateKey)}`);
    exercises.forEach((entry) => {
      lines.push(`- [${getBodyPartLabel(entry.bodyPart)}] ${entry.exerciseName}`);
      (entry.sets || []).forEach((set, i) => {
        lines.push(`    ${i + 1}セット目: ${formatSet(set)}`);
      });
    });
    if (hasMemo) {
      lines.push(`- メモ: ${note.memo.replace(/\n/g, " / ")}`);
    }
    lines.push("");
  });

  if (!hasAny) lines.push("(この期間に記録はありません)");
  return lines.join("\n");
}

async function exportRange(startKey, endKey) {
  if (!startKey || !endKey) {
    alert("開始日と終了日を選んでください。");
    return;
  }
  if (startKey > endKey) {
    alert("開始日は終了日より前の日付にしてください。");
    return;
  }

  const text = buildRangeText(startKey, endKey);
  const filename = `training-${startKey}_${endKey}.txt`;
  const file = new File([text], filename, { type: "text/plain" });

  // iOSの共有メニューが使える場合は、そこからClaudeアプリなどに送れる
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "トレーニング記録" });
    } catch (e) {
      // ユーザーが共有をキャンセルした場合などは何もしない
    }
    return;
  }

  // 共有に対応していない環境(PCのブラウザなど)ではファイルをダウンロードする
  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildAnalysisExportSection() {
  const section = document.createElement("section");
  section.className = "analysis-section";

  const heading = document.createElement("h2");
  heading.textContent = "分析用に書き出す";
  section.appendChild(heading);

  const desc = document.createElement("p");
  desc.className = "analysis-desc";
  desc.textContent = "選んだ期間の記録をファイルにして、共有メニューからClaudeアプリなどに送れます。";
  section.appendChild(desc);

  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const startRow = document.createElement("label");
  startRow.className = "analysis-date-row";
  startRow.appendChild(document.createTextNode("開始"));
  const startInput = document.createElement("input");
  startInput.type = "date";
  startInput.value = formatDateKey(firstOfMonth);
  startRow.appendChild(startInput);
  section.appendChild(startRow);

  const endRow = document.createElement("label");
  endRow.className = "analysis-date-row";
  endRow.appendChild(document.createTextNode("終了"));
  const endInput = document.createElement("input");
  endInput.type = "date";
  endInput.value = formatDateKey(now);
  endRow.appendChild(endInput);
  section.appendChild(endRow);

  const exportBtn = document.createElement("button");
  exportBtn.type = "button";
  exportBtn.className = "analysis-export-btn";
  exportBtn.textContent = "書き出す";
  exportBtn.addEventListener("click", () => exportRange(startInput.value, endInput.value));
  section.appendChild(exportBtn);

  return section;
}
