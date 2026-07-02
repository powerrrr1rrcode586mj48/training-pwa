// 数字以外の入力を弾くための共通処理(日別記録・体重メモの両方で使う)

export function sanitizeIntegerInput(value) {
  return value.replace(/[^0-9]/g, "");
}

export function sanitizeDecimalInput(value) {
  let sanitized = value.replace(/[^0-9.]/g, "");
  const firstDot = sanitized.indexOf(".");
  if (firstDot !== -1) {
    sanitized = sanitized.slice(0, firstDot + 1) + sanitized.slice(firstDot + 1).replace(/\./g, "");
  }
  return sanitized;
}
