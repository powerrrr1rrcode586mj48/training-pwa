// 日別記録(カレンダー下部のインライン一覧・種目選択は別画面・セット入力)を担当するファイル

import { BODY_PARTS } from "./body-parts.js";
import { buildBodyPartTabBar } from "./tabs.js";
import { renderCalendar } from "./calendar.js";
import { getExercises, saveExercises, getRecords, saveRecords } from "./storage.js";
import { generateId } from "./id-utils.js";
import { sanitizeIntegerInput, sanitizeDecimalInput } from "./numeric-input.js";
import { buildDayNotesSection } from "./day-notes.js";
import { showScreen } from "./screens.js";
import { formatDayTitle } from "./date-utils.js";
import { state } from "./state.js";

let pickerBodyPartId = BODY_PARTS[0].id;
let pickerEditingExerciseId = null; // 種目選択画面でインライン編集中の種目ID(なければnull)
const collapsedEntryIds = new Set(); // 折りたたまれているメニューのentryId一覧

function hasValue(set) {
  return (
    (set.weight !== "" && set.weight != null) ||
    (set.reps !== "" && set.reps != null) ||
    (set.minutes !== "" && set.minutes != null)
  );
}

// beforeDateKeyより前の日付を新しい順にたどり、extractorが何か返した最初の結果を返す
function findMostRecentBefore(beforeDateKey, records, extractor) {
  const dateKeys = Object.keys(records)
    .filter((k) => k < beforeDateKey)
    .sort()
    .reverse();
  for (const key of dateKeys) {
    const result = extractor(records[key]);
    if (result) return result;
  }
  return null;
}

function getOrCreateDayRecord(records, dateKey) {
  if (!records[dateKey]) {
    records[dateKey] = { bodyParts: [], exercises: [] };
  }
  if (!records[dateKey].exercises) records[dateKey].exercises = [];
  return records[dateKey];
}

// その日実施した部位一覧(カレンダーの色分け表示に使う)を、実際に値が入っているセットから作り直す
function recomputeBodyParts(dayRecord) {
  const parts = new Set();
  dayRecord.exercises.forEach((entry) => {
    if ((entry.sets || []).some(hasValue)) parts.add(entry.bodyPart);
  });
  dayRecord.bodyParts = Array.from(parts);
}

// ------- カレンダー下部のインライン一覧(その日すでに追加したメニュー) -------

export function openDayDetail(dateKey) {
  state.selectedDateKey = dateKey;
  renderCalendar(); // タップした日付の枠を選択状態の色にする

  const inlineSection = document.getElementById("day-detail-inline");
  inlineSection.hidden = false;
  document.getElementById("day-detail-inline-title").textContent = formatDayTitle(dateKey);

  renderDayDetailList();

  inlineSection.scrollIntoView({ behavior: "auto", block: "nearest" });
}

function renderDayDetailList() {
  const container = document.getElementById("day-detail-list");
  container.innerHTML = "";
  container.appendChild(buildListView());
}

function buildListView() {
  const dateKey = state.selectedDateKey;
  const records = getRecords();
  const dayRecord = records[dateKey];
  const entries = dayRecord ? dayRecord.exercises : [];

  const wrap = document.createElement("div");

  if (entries.length === 0) {
    const empty = document.createElement("p");
    empty.className = "placeholder-text";
    empty.textContent = "まだ何も追加されていません。「＋ メニュー追加」から追加してください。";
    wrap.appendChild(empty);
  } else {
    const list = document.createElement("div");
    list.className = "menu-entry-list";
    entries.forEach((entry) => {
      list.appendChild(buildMenuEntryCard(entry, dateKey, records));
    });
    wrap.appendChild(list);
  }

  const addMenuBtn = document.createElement("button");
  addMenuBtn.type = "button";
  addMenuBtn.className = "add-menu-btn";
  addMenuBtn.textContent = "＋ メニュー追加";
  addMenuBtn.addEventListener("click", () => {
    renderExercisePicker();
    showScreen("screen-exercise-picker");
  });
  wrap.appendChild(addMenuBtn);

  wrap.appendChild(buildDayNotesSection(dateKey));

  return wrap;
}

function buildMenuEntryCard(entry, dateKey, records) {
  const part = BODY_PARTS.find((b) => b.id === entry.bodyPart);

  const prevSets =
    findMostRecentBefore(dateKey, records, (day) => {
      const found = (day.exercises || []).find((ex) => ex.exerciseId === entry.exerciseId);
      return found && found.sets && found.sets.length > 0 ? found.sets : null;
    }) || [];

  const card = document.createElement("div");
  card.className = "exercise-record-card";
  if (collapsedEntryIds.has(entry.entryId)) card.classList.add("is-collapsed");

  const header = document.createElement("div");
  header.className = "exercise-record-header";

  const chevron = document.createElement("span");
  chevron.className = "collapse-chevron";
  chevron.textContent = collapsedEntryIds.has(entry.entryId) ? "▸" : "▾";
  header.appendChild(chevron);

  const dot = document.createElement("span");
  dot.className = "body-part-color-dot";
  dot.style.backgroundColor = part ? part.color : "#999999";
  header.appendChild(dot);
  header.appendChild(document.createTextNode(entry.exerciseName));

  // ヘッダー(削除ボタン以外)のタップで折りたたみを切り替える
  header.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    if (collapsedEntryIds.has(entry.entryId)) {
      collapsedEntryIds.delete(entry.entryId);
    } else {
      collapsedEntryIds.add(entry.entryId);
    }
    renderDayDetailList();
  });

  const deleteEntryBtn = document.createElement("button");
  deleteEntryBtn.type = "button";
  deleteEntryBtn.className = "menu-entry-delete-btn";
  deleteEntryBtn.textContent = "このメニューを削除";
  deleteEntryBtn.addEventListener("click", () => {
    const ok = confirm(`「${entry.exerciseName}」をこの日の記録から削除しますか?`);
    if (!ok) return;
    const currentRecords = getRecords();
    const dayRec = currentRecords[dateKey];
    if (!dayRec) return;
    dayRec.exercises = dayRec.exercises.filter((ex) => ex.entryId !== entry.entryId);
    recomputeBodyParts(dayRec);
    saveRecords(currentRecords);
    renderDayDetailList();
  });
  header.appendChild(deleteEntryBtn);

  card.appendChild(header);

  const rows = document.createElement("div");
  rows.className = "set-rows";
  entry.sets.forEach((set, index) => {
    rows.appendChild(buildSetRow(entry, dateKey, index, set, prevSets[index]));
  });
  card.appendChild(rows);

  const addSetBtn = document.createElement("button");
  addSetBtn.type = "button";
  addSetBtn.className = "add-set-btn";
  addSetBtn.textContent = "+ セット追加";
  addSetBtn.addEventListener("click", () => {
    const currentRecords = getRecords();
    const dayRec = currentRecords[dateKey];
    const targetEntry = dayRec.exercises.find((ex) => ex.entryId === entry.entryId);
    if (!targetEntry) return;
    if (targetEntry.bodyPart === "cardio") {
      targetEntry.sets.push({ minutes: "" });
    } else {
      // 直前のセットの重量だけコピーする(回数は毎セット変わりやすいのでコピーしない)
      const lastSet = targetEntry.sets[targetEntry.sets.length - 1];
      const copiedWeight = lastSet && lastSet.weight !== "" && lastSet.weight != null ? lastSet.weight : "";
      targetEntry.sets.push({ weight: copiedWeight, reps: "" });
    }
    saveRecords(currentRecords);
    renderDayDetailList();
  });
  card.appendChild(addSetBtn);

  return card;
}

function buildSetRow(entry, dateKey, index, set, prevSet) {
  return entry.bodyPart === "cardio"
    ? buildCardioSetRow(entry, dateKey, index, set, prevSet)
    : buildStrengthSetRow(entry, dateKey, index, set, prevSet);
}

function buildSetIndexLabel(index) {
  const label = document.createElement("span");
  label.className = "set-index-label";
  label.textContent = String(index + 1);
  return label;
}

function buildSetDeleteButton(entry, dateKey, index) {
  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "set-delete-btn";
  deleteBtn.textContent = "×";
  deleteBtn.setAttribute("aria-label", "このセットを削除");
  deleteBtn.addEventListener("click", () => {
    const currentRecords = getRecords();
    const dayRec = currentRecords[dateKey];
    if (!dayRec) return;
    const targetEntry = dayRec.exercises.find((ex) => ex.entryId === entry.entryId);
    if (!targetEntry) return;
    targetEntry.sets.splice(index, 1);
    recomputeBodyParts(dayRec);
    saveRecords(currentRecords);
    renderDayDetailList();
  });
  return deleteBtn;
}

function buildStrengthSetRow(entry, dateKey, index, set, prevSet) {
  const row = document.createElement("div");
  row.className = "set-row";
  row.appendChild(buildSetIndexLabel(index));

  const weightInput = document.createElement("input");
  weightInput.type = "text";
  weightInput.inputMode = "decimal";
  weightInput.className = "set-weight-input";
  weightInput.placeholder = prevSet && prevSet.weight !== "" && prevSet.weight != null ? String(prevSet.weight) : "";
  weightInput.value = set.weight === "" || set.weight == null ? "" : set.weight;
  weightInput.addEventListener("input", () => {
    const sanitized = sanitizeDecimalInput(weightInput.value);
    if (sanitized !== weightInput.value) weightInput.value = sanitized;
    updateSetValue(dateKey, entry.entryId, index, "weight", sanitized);
  });
  row.appendChild(weightInput);

  const kgLabel = document.createElement("span");
  kgLabel.className = "set-unit";
  kgLabel.textContent = "kg";
  row.appendChild(kgLabel);

  const repsInput = document.createElement("input");
  repsInput.type = "text";
  repsInput.inputMode = "numeric";
  repsInput.className = "set-reps-input";
  repsInput.placeholder = prevSet && prevSet.reps !== "" && prevSet.reps != null ? String(prevSet.reps) : "";
  repsInput.value = set.reps === "" || set.reps == null ? "" : set.reps;
  repsInput.addEventListener("input", () => {
    const sanitized = sanitizeIntegerInput(repsInput.value);
    if (sanitized !== repsInput.value) repsInput.value = sanitized;
    updateSetValue(dateKey, entry.entryId, index, "reps", sanitized);
  });
  row.appendChild(repsInput);

  const repsLabel = document.createElement("span");
  repsLabel.className = "set-unit";
  repsLabel.textContent = "回";
  row.appendChild(repsLabel);

  row.appendChild(buildSetDeleteButton(entry, dateKey, index));

  return row;
}

function buildCardioSetRow(entry, dateKey, index, set, prevSet) {
  const row = document.createElement("div");
  row.className = "set-row";
  row.appendChild(buildSetIndexLabel(index));

  const minutesInput = document.createElement("input");
  minutesInput.type = "text";
  minutesInput.inputMode = "numeric";
  minutesInput.className = "set-minutes-input";
  minutesInput.placeholder = prevSet && prevSet.minutes !== "" && prevSet.minutes != null ? String(prevSet.minutes) : "";
  minutesInput.value = set.minutes === "" || set.minutes == null ? "" : set.minutes;
  minutesInput.addEventListener("input", () => {
    const sanitized = sanitizeIntegerInput(minutesInput.value);
    if (sanitized !== minutesInput.value) minutesInput.value = sanitized;
    updateSetValue(dateKey, entry.entryId, index, "minutes", sanitized);
  });
  row.appendChild(minutesInput);

  const minutesLabel = document.createElement("span");
  minutesLabel.className = "set-unit";
  minutesLabel.textContent = "分";
  row.appendChild(minutesLabel);

  row.appendChild(buildSetDeleteButton(entry, dateKey, index));

  return row;
}

// 入力欄の値が変わるたびに保存する(この一覧自体は再描画しない。再描画すると入力中にフォーカスが外れてしまうため)
function updateSetValue(dateKey, entryId, index, field, rawValue) {
  const records = getRecords();
  const dayRec = getOrCreateDayRecord(records, dateKey);
  const entry = dayRec.exercises.find((ex) => ex.entryId === entryId);
  if (!entry) return;
  entry.sets[index][field] = rawValue === "" ? "" : Number(rawValue);
  recomputeBodyParts(dayRec);
  saveRecords(records);
}

// ------- 種目選択画面(登録済みの種目からその日のメニューに追加する) -------

function renderExercisePicker() {
  const container = document.getElementById("exercise-picker-content");
  container.innerHTML = "";

  container.appendChild(
    buildBodyPartTabBar(pickerBodyPartId, (id) => {
      pickerBodyPartId = id;
      pickerEditingExerciseId = null;
      renderExercisePicker();
    })
  );

  const exercisesMaster = getExercises();
  const partExercises = exercisesMaster[pickerBodyPartId] || [];

  if (partExercises.length === 0) {
    const empty = document.createElement("p");
    empty.className = "placeholder-text";
    empty.textContent = "この部位にはまだ種目がありません。下の欄から追加できます。";
    container.appendChild(empty);
  } else {
    const list = document.createElement("ul");
    list.className = "picker-exercise-list";
    partExercises.forEach((exercise) => {
      list.appendChild(buildPickerExerciseRow(exercise, exercisesMaster));
    });
    container.appendChild(list);
  }

  container.appendChild(buildPickerAddForm(exercisesMaster));
}

function buildPickerExerciseRow(exercise, exercisesMaster) {
  const li = document.createElement("li");
  li.className = "picker-exercise-row";

  if (pickerEditingExerciseId === exercise.id) {
    const input = document.createElement("input");
    input.type = "text";
    input.className = "exercise-edit-input";
    input.value = exercise.name;

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "exercise-save-btn";
    saveBtn.textContent = "保存";
    saveBtn.addEventListener("click", () => {
      const newName = input.value.trim();
      if (newName) {
        exercise.name = newName;
        saveExercises(exercisesMaster);
      }
      pickerEditingExerciseId = null;
      renderExercisePicker();
    });

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "exercise-cancel-btn";
    cancelBtn.textContent = "キャンセル";
    cancelBtn.addEventListener("click", () => {
      pickerEditingExerciseId = null;
      renderExercisePicker();
    });

    li.appendChild(input);
    li.appendChild(saveBtn);
    li.appendChild(cancelBtn);
    return li;
  }

  const selectBtn = document.createElement("button");
  selectBtn.type = "button";
  selectBtn.className = "picker-exercise-item";
  selectBtn.textContent = exercise.name;
  selectBtn.addEventListener("click", () => {
    addMenuEntry(exercise, pickerBodyPartId);
  });
  li.appendChild(selectBtn);

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "exercise-edit-btn";
  editBtn.textContent = "編集";
  editBtn.addEventListener("click", () => {
    pickerEditingExerciseId = exercise.id;
    renderExercisePicker();
  });
  li.appendChild(editBtn);

  return li;
}

function buildPickerAddForm(exercisesMaster) {
  const form = document.createElement("form");
  form.className = "add-exercise-form";

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "新しい種目名";
  input.required = true;

  const addBtn = document.createElement("button");
  addBtn.type = "submit";
  addBtn.textContent = "追加";

  form.appendChild(input);
  form.appendChild(addBtn);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    if (!exercisesMaster[pickerBodyPartId]) exercisesMaster[pickerBodyPartId] = [];
    exercisesMaster[pickerBodyPartId].push({ id: generateId("ex"), name });
    saveExercises(exercisesMaster);
    renderExercisePicker();
  });

  return form;
}

function addMenuEntry(exercise, bodyPartId) {
  const dateKey = state.selectedDateKey;
  const records = getRecords();
  const dayRec = getOrCreateDayRecord(records, dateKey);

  // 前回この種目を行った時のセット内容を、そのままコピーして今日のメニューにする
  const prevSets =
    findMostRecentBefore(dateKey, records, (day) => {
      const found = (day.exercises || []).find((ex) => ex.exerciseId === exercise.id);
      return found && found.sets && found.sets.length > 0 ? found.sets : null;
    }) || [];

  dayRec.exercises.push({
    entryId: generateId("entry"),
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    bodyPart: bodyPartId,
    sets: prevSets.map((s) => ({ ...s })),
  });
  recomputeBodyParts(dayRec);
  saveRecords(records);

  showScreen("screen-calendar");
  renderDayDetailList(); // 追加した内容をインライン一覧に反映する
}
