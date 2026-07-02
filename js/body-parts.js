// 部位の一覧(固定リスト)。カレンダーの色分け・種目管理・記録画面で共通して使う。

export const BODY_PARTS = [
  { id: "chest", label: "胸", color: "#e57373" },
  { id: "back", label: "背中", color: "#64b5f6" },
  { id: "legs", label: "脚", color: "#81c784" },
  { id: "shoulder", label: "肩", color: "#ffb74d" },
  { id: "arm", label: "腕", color: "#ba68c8" },
  { id: "abs", label: "腹", color: "#4db6ac" },
  { id: "cardio", label: "有酸素", color: "#fff176" },
];

export function getBodyPartLabel(id) {
  const found = BODY_PARTS.find((b) => b.id === id);
  return found ? found.label : id;
}

export function getBodyPartColor(id) {
  const found = BODY_PARTS.find((b) => b.id === id);
  return found ? found.color : "#999999";
}
