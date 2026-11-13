// Mirrors public.normalize_alias() in supabase/migrations/*_dictionary.sql. Keep the two in step.
export function normalizeAlias(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export type AliasMap = Map<string, string>; // alias_normalized -> test id

export type Lookup =
  | { kind: "exact"; testId: string }
  | { kind: "suggestion"; testId: string } // never auto-applied silently: shown to the user to check
  | { kind: "none" };

// Order (§8.4): exact alias, then a strict fuzzy match that only suggests.
// Fuzzy is deliberately narrow: long names only, one edit, and a single unambiguous candidate.
// Short names like "T3"/"T4" or "ALT"/"ALP" are one edit apart, so they never fuzzy-match.
export function lookupAlias(name: string, aliases: AliasMap): Lookup {
  const key = normalizeAlias(name);
  const exact = aliases.get(key);
  if (exact) return { kind: "exact", testId: exact };
  if (key.length < 8) return { kind: "none" };
  const hits = new Set<string>();
  for (const [alias, testId] of aliases) {
    if (Math.abs(alias.length - key.length) <= 1 && levenshtein(alias, key) <= 1) hits.add(testId);
  }
  return hits.size === 1 ? { kind: "suggestion", testId: [...hits][0] } : { kind: "none" };
}
