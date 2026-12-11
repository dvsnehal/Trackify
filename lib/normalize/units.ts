// Unit handling is deterministic only (§8.4). Analyte-specific factors live in the
// unit_conversions table with a citation each; this file only normalises how a unit is *written*.

export function normalizeUnit(raw: string | null | undefined): string {
  if (!raw) return "";
  let u = raw
    .toLowerCase()
    .replace(/[μµ]/g, "u")
    .replace(/²/g, "2")
    .replace(/³/g, "3")
    .replace(/\s+/g, "");
  u = u
    .replace(/mcg/g, "ug")
    .replace(/cu\.?mm|cmm|mm\^?3/g, "ul")
    .replace(/^gm(?=[/%])/, "g")
    .replace(/^(m?g)%$/, "$1/dl")
    .replace(/^(x|\*)?10[\^*]?3|^thou(sand)?s?|^k(?=\/)/, "10^3") // "K/uL": K = thousand
    .replace(/^(x|\*)?10[\^*]?6|^mill?(ion)?s?(?=\/)/, "10^6")
    .replace(/^(x|\*)?10[\^*]?9/, "10^9")
    .replace(/^(x|\*)?10[\^*]?12/, "10^12")
    .replace(/^la(kh|c)s?/, "10^5")
    .replace(/^cells\//, "/")
    .replace(/^mm\/(1st)?h(ou)?r?$/, "mm/hr")
    .replace(/^percent$/, "%");
  if (u === "iu/l") u = "u/l"; // enzyme activity: IU and U are the same unit
  return u;
}

export type Conversion = { from_unit: string; factor: number; offset: number };

export type Converted = { value: number; unit: string | null };

// Returns null when the unit is not recognised for this test: the caller keeps the raw value,
// flags the row, and leaves it off mixed-unit charts.
export function toCanonical(
  value: number,
  unitRaw: string | null | undefined,
  canonicalUnit: string | null,
  conversions: Conversion[],
): Converted | null {
  if (canonicalUnit === null) return { value, unit: null }; // ratios, pH: no unit to reconcile
  const key = normalizeUnit(unitRaw);
  if (!key) return null;
  if (key === normalizeUnit(canonicalUnit)) return { value, unit: canonicalUnit };
  const c = conversions.find((x) => x.from_unit === key);
  if (!c) return null;
  return { value: roundSig(value * c.factor + c.offset), unit: canonicalUnit };
}

// 4 significant figures: enough for any lab value, and hides float noise from the division.
function roundSig(n: number): number {
  return Number(n.toPrecision(4));
}
