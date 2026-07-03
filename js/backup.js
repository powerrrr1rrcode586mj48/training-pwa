// データのバックアップ(JSONファイルへの書き出し・読み込み)

import { exportAllData, importAllData } from "./storage.js";
import { renderCalendar } from "./calendar.js";

function formatBackupFilename() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `training-backup-${y}${m}${d}.json`;
}

function handleExport() {
  const data = exportAllData();
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = formatBackupFilename();
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function handleImportFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try {
      data = JSON.parse(reader.result);
    } catch (e) {
      alert("ファイルの読み込みに失敗しました。正しいバックアップファイルか確認してください。");
      return;
    }
    const ok = confirm("読み込むと、今のデータは上書きされます。よろしいですか?");
    if (!ok) return;
    importAllData(data);
    renderCalendar();
    alert("データを読み込みました。");
  };
  reader.readAsText(file);
}

export function buildBackupSection() {
  const section = document.createElement("section");
  section.className = "backup-section";

  const heading = document.createElement("h2");
  heading.textContent = "データのバックアップ";
  section.appendChild(heading);

  const buttonRow = document.createElement("div");
  buttonRow.className = "backup-buttons";

  const exportBtn = document.createElement("button");
  exportBtn.type = "button";
  exportBtn.className = "backup-export-btn";
  exportBtn.textContent = "書き出す";
  exportBtn.addEventListener("click", handleExport);
  buttonRow.appendChild(exportBtn);

  const importBtn = document.createElement("button");
  importBtn.type = "button";
  importBtn.className = "backup-import-btn";
  importBtn.textContent = "読み込む";

  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "application/json";
  fileInput.hidden = true;
  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (file) handleImportFile(file);
    fileInput.value = "";
  });
  importBtn.addEventListener("click", () => fileInput.click());

  buttonRow.appendChild(importBtn);
  buttonRow.appendChild(fileInput);

  section.appendChild(buttonRow);

  return section;
}
