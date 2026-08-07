// 種目管理画面(部位ごとの種目の追加・編集・削除)の描画を担当するファイル

import { BODY_PARTS } from "./body-parts.js";
import { buildBodyPartTabBar } from "./tabs.js";
import { getExercises, saveExercises } from "./storage.js";
import { generateId } from "./id-utils.js";
import { buildBackupSection } from "./backup.js";
import { buildAnalysisExportSection } from "./analysis-export.js";

let editingExerciseId = null; // 今インライン編集中の種目ID(なければnull)
let activeBodyPartId = BODY_PARTS[0].id; // 今タブで選択中の部位

export function renderExerciseManage() {
  const container = document.getElementById("exercise-manage-content");
  const exercises = getExercises();
  container.innerHTML = "";

  container.appendChild(buildBackupSection());
  container.appendChild(buildAnalysisExportSection());

  container.appendChild(
    buildBodyPartTabBar(activeBodyPartId, (id) => {
      activeBodyPartId = id; // タップ1回で即座にタブを切り替える
      renderExerciseManage();
    })
  );
  container.appendChild(buildBodyPartPanel(activeBodyPartId, exercises));
}

function buildBodyPartPanel(bodyPartId, exercises) {
  const part = BODY_PARTS.find((b) => b.id === bodyPartId);
  const panel = document.createElement("section");
  panel.className = "body-part-panel";

  const list = document.createElement("ul");
  list.className = "exercise-list";
  const partExercises = exercises[part.id] || [];
  partExercises.forEach((exercise) => {
    list.appendChild(buildExerciseItem(part, exercise, exercises));
  });
  panel.appendChild(list);

  panel.appendChild(buildAddForm(part, exercises));

  return panel;
}

function buildExerciseItem(part, exercise, exercises) {
  const li = document.createElement("li");
  li.className = "exercise-item";

  if (editingExerciseId === exercise.id) {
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
        saveExercises(exercises);
      }
      editingExerciseId = null;
      renderExerciseManage();
    });

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "exercise-cancel-btn";
    cancelBtn.textContent = "キャンセル";
    cancelBtn.addEventListener("click", () => {
      editingExerciseId = null;
      renderExerciseManage();
    });

    li.appendChild(input);
    li.appendChild(saveBtn);
    li.appendChild(cancelBtn);
    return li;
  }

  const name = document.createElement("span");
  name.className = "exercise-name";
  name.textContent = exercise.name;

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "exercise-edit-btn";
  editBtn.textContent = "編集";
  editBtn.addEventListener("click", () => {
    editingExerciseId = exercise.id;
    renderExerciseManage();
  });

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "exercise-delete-btn";
  deleteBtn.textContent = "削除";
  deleteBtn.addEventListener("click", () => {
    const ok = confirm(`「${exercise.name}」を削除しますか?(過去の記録はそのまま残ります)`);
    if (!ok) return;
    exercises[part.id] = exercises[part.id].filter((ex) => ex.id !== exercise.id);
    saveExercises(exercises);
    renderExerciseManage();
  });

  li.appendChild(name);
  li.appendChild(editBtn);
  li.appendChild(deleteBtn);
  return li;
}

function buildAddForm(part, exercises) {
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
    if (!exercises[part.id]) exercises[part.id] = [];
    exercises[part.id].push({ id: generateId("ex"), name });
    saveExercises(exercises);
    renderExerciseManage();
  });

  return form;
}
