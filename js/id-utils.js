// ランダムなID発行(種目管理・日別記録のどちらからも使う共通処理)

export function generateId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
