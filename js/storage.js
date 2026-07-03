// localStorageへの読み書きは、必ずこのファイルの関数を経由して行う。
// (他のファイルからlocalStorageを直接触らないことで、保存形式の変更に強くする)

const KEYS = {
  EXERCISES: "exercises",
  RECORDS: "records",
  DAY_NOTES: "dayNotes",
};

const DEFAULT_EXERCISES = {
  chest: [{ id: "ex_bench", name: "ベンチプレス" }],
  back: [{ id: "ex_pulldown", name: "ラットプルダウン" }],
  legs: [{ id: "ex_squat", name: "スクワット" }],
  shoulder: [{ id: "ex_shoulder_press", name: "ショルダープレス" }],
  arm: [{ id: "ex_curl", name: "アームカール" }],
  abs: [{ id: "ex_crunch", name: "クランチ" }],
  cardio: [{ id: "ex_running", name: "ランニング" }],
};

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error(`localStorageの読み込みに失敗しました: ${key}`, e);
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`localStorageの保存に失敗しました: ${key}`, e);
  }
}

export function getExercises() {
  return readJSON(KEYS.EXERCISES, DEFAULT_EXERCISES);
}

export function saveExercises(exercises) {
  writeJSON(KEYS.EXERCISES, exercises);
}

export function getRecords() {
  return readJSON(KEYS.RECORDS, {});
}

export function saveRecords(records) {
  writeJSON(KEYS.RECORDS, records);
}

export function getDayNotes() {
  return readJSON(KEYS.DAY_NOTES, {});
}

export function saveDayNotes(dayNotes) {
  writeJSON(KEYS.DAY_NOTES, dayNotes);
}

// バックアップの書き出し・読み込みで使う、全データの一括取得/一括保存
export function exportAllData() {
  return {
    exercises: getExercises(),
    records: getRecords(),
    dayNotes: getDayNotes(),
  };
}

export function importAllData(data) {
  if (data.exercises) saveExercises(data.exercises);
  if (data.records) saveRecords(data.records);
  if (data.dayNotes) saveDayNotes(data.dayNotes);
}
