export type Tree = { [key: string]: string | Tree };

/** Deep-merge a locale over English so any missing or blank translation falls back to English. */
export function mergeMessages(base: Tree, override: Tree): Tree {
  const result: Tree = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = base[key];
    if (typeof value === "string") { if (value.trim() && typeof current === "string") result[key] = value; }
    else if (current && typeof current === "object") result[key] = mergeMessages(current, value);
  }
  return result;
}

/** Keys present in English but missing or blank in a locale. */
export function missingKeys(base: Tree, target: Tree, prefix = ""): string[] {
  return Object.entries(base).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    const other = target?.[key];
    if (typeof value === "string") return typeof other === "string" && other.trim() ? [] : [path];
    return missingKeys(value, (other && typeof other === "object" ? other : {}) as Tree, path);
  });
}

/** ICU argument names in a message, e.g. {count} or {count, plural, ...}. */
export function placeholders(message: string): string[] {
  // Plural/select branches ("one {batch}") are text, not arguments.
  const pattern = /(?<!(?:zero|one|two|few|many|other|=\d+)\s*)\{\s*([a-zA-Z_]\w*)\s*(?:,|\})/g;
  return [...new Set([...message.matchAll(pattern)].map((match) => match[1]))].sort();
}
