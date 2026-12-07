export interface ParsedIngredient {
  group_name: string;
  raw_text: string;
  quantity: number | null;
  unit_code: string | null;
  note: string;
  optional: boolean;
}

const KNOWN_UNITS = new Set([
  "g",
  "kg",
  "mg",
  "ml",
  "l",
  "tsp",
  "tbsp",
  "cup",
  "cups",
  "oz",
  "lb",
  "lbs",
  "katori",
  "handful",
  "pinch",
  "chai_spoon",
  "clove",
  "cloves",
  "piece",
  "pieces",
]);

function parseQuantityToken(token: string): number | null {
  const cleaned = token.trim();
  if (!cleaned) return null;
  const mixed = cleaned.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const whole = Number(mixed[1]);
    const num = Number(mixed[2]);
    const den = Number(mixed[3]);
    return den > 0 ? Number((whole + num / den).toFixed(3)) : null;
  }
  const frac = cleaned.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    const num = Number(frac[1]);
    const den = Number(frac[2]);
    return den > 0 ? Number((num / den).toFixed(3)) : null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function parseIngredientLine(line: string, groupName = "Main"): ParsedIngredient | null {
  const trimmed = line.replace(/^([-*•]|\d+[.)])\s+/, "").trim();
  if (!trimmed) return null;

  const optional = /\(optional\)|\boptional\b/i.test(trimmed);
  const withoutOpt = trimmed.replace(/\(optional\)/gi, "").trim();
  const [mainPart, ...noteParts] = withoutOpt.split(",");
  const note = noteParts.join(",").trim();

  // Match leading quantity (e.g. "1 1/2", "1/2", "2.5", "500")
  const qtyMatch = (mainPart ?? "").trim().match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s+(.*)$/);
  let quantity: number | null = null;
  let rest = (mainPart ?? "").trim();

  if (qtyMatch) {
    quantity = parseQuantityToken(qtyMatch[1] ?? "");
    rest = (qtyMatch[2] ?? "").trim();
  }

  let unit_code: string | null = null;
  const firstWordMatch = rest.match(/^([a-zA-Z_]+)\s+(.*)$/);
  if (firstWordMatch && KNOWN_UNITS.has((firstWordMatch[1] ?? "").toLowerCase())) {
    const candidate = (firstWordMatch[1] ?? "").toLowerCase();
    unit_code = candidate === "cups" ? "cup" : candidate === "lbs" ? "lb" : candidate === "cloves" ? "clove" : candidate === "pieces" ? "piece" : candidate;
  }

  return {
    group_name: groupName,
    raw_text: trimmed,
    quantity,
    unit_code,
    note,
    optional,
  };
}

export function parseIngredientBlock(text: string): ParsedIngredient[] {
  let currentGroup = "Main";
  const parsed: ParsedIngredient[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.endsWith(":") && line.length < 48) {
      currentGroup = line.slice(0, -1).trim() || "Main";
      continue;
    }
    const item = parseIngredientLine(line, currentGroup);
    if (item) parsed.push(item);
  }
  return parsed;
}
