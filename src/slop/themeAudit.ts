import { themeRule, type ThemeSeverity } from "./themeRules";

export type CssSource = {
  path: string;
  content: string;
};

export type ThemeFinding = {
  id: string;
  ruleId: string;
  title: string;
  severity: ThemeSeverity;
  file: string;
  line: number;
  why: string;
  fix: string;
  evidence: string;
};

export type ThemeAuditReport = {
  scannedFiles: number;
  score: number | null;
  slopLevel: "low" | "medium" | "high";
  overview: string;
  findings: ThemeFinding[];
};

type Rgb = { r: number; g: number; b: number };
type Decl = { prop: string; value: string; line: number; file: string; rule: number };

const TAILWIND_HEX = new Set(
  [
    "#64748b",
    "#6b7280",
    "#71717a",
    "#737373",
    "#78716c",
    "#ef4444",
    "#f97316",
    "#f59e0b",
    "#eab308",
    "#84cc16",
    "#22c55e",
    "#10b981",
    "#14b8a6",
    "#06b6d4",
    "#0ea5e9",
    "#3b82f6",
    "#6366f1",
    "#818cf8",
    "#4f46e5",
    "#8b5cf6",
    "#a855f7",
    "#7c3aed",
    "#c084fc",
    "#d946ef",
    "#e879f9",
    "#ec4899",
    "#f43f5e",
    "#990ffa",
    "#e60076",
  ].map((hex) => hex.toLowerCase()),
);

const GENERIC_FONTS = new Set([
  "inter",
  "system-ui",
  "-apple-system",
  "blinkmacsystemfont",
  "segoe ui",
  "helvetica neue",
  "helvetica",
  "arial",
  "sans-serif",
  "ui-sans-serif",
  "roboto",
  "noto sans",
  "apple color emoji",
  "segoe ui emoji",
  "segoe ui symbol",
  "emoji",
  "sans",
  "serif",
  "ui-monospace",
  "monospace",
  "cursive",
  "fantasy",
  "inherit",
  "initial",
  "unset",
  "revert",
]);

const NAMED: Record<string, Rgb> = {
  white: { r: 255, g: 255, b: 255 },
  black: { r: 0, g: 0, b: 0 },
  indigo: { r: 75, g: 0, b: 130 },
  purple: { r: 128, g: 0, b: 128 },
  violet: { r: 238, g: 130, b: 238 },
  fuchsia: { r: 255, g: 0, b: 255 },
  magenta: { r: 255, g: 0, b: 255 },
  blueviolet: { r: 138, g: 43, b: 226 },
  mediumpurple: { r: 147, g: 112, b: 219 },
  darkviolet: { r: 148, g: 0, b: 211 },
  orchid: { r: 218, g: 112, b: 214 },
  hotpink: { r: 255, g: 105, b: 180 },
  deeppink: { r: 255, g: 20, b: 147 },
  pink: { r: 255, g: 192, b: 203 },
  gray: { r: 128, g: 128, b: 128 },
  grey: { r: 128, g: 128, b: 128 },
  silver: { r: 192, g: 192, b: 192 },
  dimgray: { r: 105, g: 105, b: 105 },
  dimgrey: { r: 105, g: 105, b: 105 },
};

const RADIUS_OK = new Set([0, 2, 4, 6, 8, 12, 16, 24, 999, 9999]);
const SPACING_PROPS = /^(?:padding|margin|gap|row-gap|column-gap|inset)(?:-(?:top|right|bottom|left|inline|block|x|y))?$/;
const PER_RULE_CAP: Record<string, number> = {
  "ai-purple-gradient": 6,
  "tailwind-default-palette": 1,
  "too-many-colors": 1,
  "inconsistent-spacing": 6,
  "random-border-radii": 6,
  "low-contrast-text": 8,
  "default-system-font": 1,
  "glass-glow-overuse": 6,
  "no-design-tokens": 1,
};

const NO_CSS = "No CSS files found to check";

export function auditCssTheme(files: CssSource[]): ThemeAuditReport {
  const cssFiles = files.filter((file) => file.content.trim().length > 0 || file.path);
  if (cssFiles.length === 0) {
    return {
      scannedFiles: 0,
      score: null,
      slopLevel: "low",
      overview: NO_CSS,
      findings: [],
    };
  }

  const prepared = cssFiles.map((file) => ({
    path: file.path,
    text: stripComments(file.content),
  }));
  const declarations = prepared.flatMap((file) => collectDeclarations(file.path, file.text));
  const findings: ThemeFinding[] = [];
  const counts = new Map<string, number>();

  const push = (
    ruleId: string,
    file: string,
    line: number,
    evidence: string,
  ) => {
    const cap = PER_RULE_CAP[ruleId] ?? 4;
    const used = counts.get(ruleId) ?? 0;
    if (used >= cap) return;
    const key = `${ruleId}|${file}|${line}`;
    if (findings.some((item) => `${item.ruleId}|${item.file}|${item.line}` === key)) return;
    const rule = themeRule(ruleId);
    counts.set(ruleId, used + 1);
    findings.push({
      id: `${ruleId}-${findings.length + 1}`,
      ruleId,
      title: rule.title,
      severity: rule.severity,
      file,
      line,
      why: rule.why,
      fix: rule.fix,
      evidence: evidence.trim().slice(0, 180),
    });
  };

  const tokens = new Map<string, Rgb>();
  for (const decl of declarations) {
    if (!decl.prop.startsWith("--")) continue;
    const color = firstColor(decl.value, tokens);
    if (color) tokens.set(decl.prop, color);
  }

  flagGradients(declarations, prepared, tokens, push);
  flagTailwindPalette(declarations, push);
  flagTooManyColors(declarations, tokens, push);
  flagSpacing(declarations, push);
  flagRadii(declarations, push);
  flagContrast(declarations, tokens, push);
  flagFonts(declarations, push);
  flagGlass(declarations, prepared, push);
  flagMissingTokens(declarations, tokens, push);

  const rank = { high: 0, medium: 1, low: 2 };
  findings.sort((a, b) => rank[a.severity] - rank[b.severity] || a.file.localeCompare(b.file) || a.line - b.line);

  const penalty = findings.reduce((sum, finding) => {
    if (finding.severity === "high") return sum + 14;
    if (finding.severity === "medium") return sum + 8;
    return sum + 4;
  }, 0);
  const score = Math.max(0, 100 - penalty);
  const slopLevel = score >= 80 ? "low" : score >= 55 ? "medium" : "high";
  const fileLabel = `${cssFiles.length} CSS file${cssFiles.length === 1 ? "" : "s"}`;
  const overview =
    findings.length === 0
      ? `Theme score ${score}/100 across ${fileLabel}. No generic AI theme patterns found.`
      : `Theme score ${score}/100 across ${fileLabel}. ${findings.length} theme slop finding${findings.length === 1 ? "" : "s"}.`;

  return { scannedFiles: cssFiles.length, score, slopLevel, overview, findings };
}

function flagGradients(
  declarations: Decl[],
  files: Array<{ path: string; text: string }>,
  tokens: Map<string, Rgb>,
  push: (ruleId: string, file: string, line: number, evidence: string) => void,
) {
  for (const decl of declarations) {
    if (!/gradient\s*\(/i.test(decl.value)) continue;
    if (valueHasAiPurple(decl.value, tokens)) {
      push("ai-purple-gradient", decl.file, decl.line, decl.value);
    }
  }
  const utility = /\b(?:from|via|to)-(?:indigo|violet|purple|fuchsia|pink)(?:-\d{2,3})?\b/;
  for (const file of files) {
    const lines = file.text.split("\n");
    lines.forEach((line, index) => {
      if (utility.test(line) && /gradient|@apply/i.test(line)) {
        push("ai-purple-gradient", file.path, index + 1, line.trim());
      }
    });
  }
}

function flagTailwindPalette(
  declarations: Decl[],
  push: (ruleId: string, file: string, line: number, evidence: string) => void,
) {
  const hits: Array<{ hex: string; decl: Decl }> = [];
  const seen = new Set<string>();
  for (const decl of declarations) {
    for (const hex of hexesIn(decl.value)) {
      const key = normalizeHex(hex);
      if (!key || !TAILWIND_HEX.has(key) || seen.has(key)) continue;
      seen.add(key);
      hits.push({ hex: key, decl });
    }
  }
  if (hits.length < 4) return;
  const first = hits[0];
  if (!first) return;
  push(
    "tailwind-default-palette",
    first.decl.file,
    first.decl.line,
    hits
      .slice(0, 6)
      .map((hit) => hit.hex)
      .join(", "),
  );
}

function flagTooManyColors(
  declarations: Decl[],
  tokens: Map<string, Rgb>,
  push: (ruleId: string, file: string, line: number, evidence: string) => void,
) {
  const buckets = new Set<string>();
  let ninth: Decl | null = null;
  for (const decl of declarations) {
    for (const color of colorsIn(decl.value, tokens)) {
      const hsl = hslOf(color);
      if (hsl.s < 0.18) continue;
      const bucket = `${Math.round(hsl.h / 18)}:${Math.round(hsl.l * 4)}`;
      if (buckets.has(bucket)) continue;
      buckets.add(bucket);
      if (buckets.size === 9) ninth = decl;
    }
  }
  if (buckets.size > 8 && ninth) {
    push("too-many-colors", ninth.file, ninth.line, `${buckets.size} distinct colors`);
  }
}

function flagSpacing(
  declarations: Decl[],
  push: (ruleId: string, file: string, line: number, evidence: string) => void,
) {
  for (const decl of declarations) {
    if (!SPACING_PROPS.test(decl.prop)) continue;
    for (const px of lengthPx(decl.value)) {
      const rounded = Math.round(px);
      if (rounded === 0 || rounded === 1 || rounded === 2) continue;
      if (Math.abs(px - rounded) > 0.05) continue;
      if (rounded % 4 !== 0) {
        push("inconsistent-spacing", decl.file, decl.line, `${decl.prop}: ${decl.value}`);
        break;
      }
    }
  }
}

function flagRadii(
  declarations: Decl[],
  push: (ruleId: string, file: string, line: number, evidence: string) => void,
) {
  for (const decl of declarations) {
    if (!decl.prop.includes("radius")) continue;
    if (/\b(?:50%|100%)\b/.test(decl.value) && !/\d+px/.test(decl.value)) continue;
    for (const px of lengthPx(decl.value)) {
      const rounded = Math.round(px);
      if (RADIUS_OK.has(rounded)) continue;
      push("random-border-radii", decl.file, decl.line, `${decl.prop}: ${decl.value}`);
      break;
    }
  }
}

function flagContrast(
  declarations: Decl[],
  tokens: Map<string, Rgb>,
  push: (ruleId: string, file: string, line: number, evidence: string) => void,
) {
  const groups = new Map<string, Decl[]>();
  for (const decl of declarations) {
    const key = `${decl.file}#${decl.rule}`;
    const list = groups.get(key) ?? [];
    list.push(decl);
    groups.set(key, list);
  }

  for (const group of groups.values()) {
    const bgDecl = group.find(
      (decl) =>
        (decl.prop === "background-color" || decl.prop === "background") &&
        !/gradient\s*\(/i.test(decl.value) &&
        firstColor(decl.value, tokens),
    );
    const background = bgDecl ? firstColor(bgDecl.value, tokens) : null;
    for (const decl of group) {
      if (decl.prop !== "color") continue;
      const text = firstColor(decl.value, tokens);
      if (!text) continue;
      const against = background ?? { r: 255, g: 255, b: 255 };
      const ratio = contrastRatio(text, against);
      const lum = luminance(text);
      const onWhite = contrastRatio(text, { r: 255, g: 255, b: 255 });
      const failedPair = ratio < 4.5 && (background !== null || (lum > 0.35 && lum < 0.82 && onWhite < 4.5));
      if (!failedPair) continue;
      push(
        "low-contrast-text",
        decl.file,
        decl.line,
        `${decl.value.trim()} contrast ${ratio.toFixed(2)}:1`,
      );
    }
  }
}

function flagFonts(
  declarations: Decl[],
  push: (ruleId: string, file: string, line: number, evidence: string) => void,
) {
  const faces: Array<{ name: string; decl: Decl }> = [];
  for (const decl of declarations) {
    if (decl.prop !== "font-family" && decl.prop !== "font") continue;
    for (const family of familiesOf(decl.value)) {
      faces.push({ name: family, decl });
    }
  }
  if (faces.length === 0) return;
  const named = faces.filter((face) => !face.name.startsWith("var("));
  if (named.length === 0) return;
  if (named.some((face) => !GENERIC_FONTS.has(face.name))) return;
  const first = named[0];
  if (!first) return;
  push("default-system-font", first.decl.file, first.decl.line, first.decl.value);
}

function flagGlass(
  declarations: Decl[],
  files: Array<{ path: string; text: string }>,
  push: (ruleId: string, file: string, line: number, evidence: string) => void,
) {
  const hits: Array<{ file: string; line: number; evidence: string }> = [];
  for (const decl of declarations) {
    if (/backdrop-filter/.test(decl.prop) && /blur\s*\(/i.test(decl.value)) {
      hits.push({ file: decl.file, line: decl.line, evidence: decl.value });
      continue;
    }
    if (decl.prop === "box-shadow" && isColoredGlow(decl.value)) {
      hits.push({ file: decl.file, line: decl.line, evidence: decl.value });
    }
  }
  for (const file of files) {
    file.text.split("\n").forEach((line, index) => {
      if (/\bbackdrop-blur(?:-\w+)?\b|\bblur-(?:2xl|3xl)\b/.test(line)) {
        hits.push({ file: file.path, line: index + 1, evidence: line.trim() });
      }
    });
  }
  if (hits.length < 2) return;
  for (const hit of hits) push("glass-glow-overuse", hit.file, hit.line, hit.evidence);
}

function flagMissingTokens(
  declarations: Decl[],
  tokens: Map<string, Rgb>,
  push: (ruleId: string, file: string, line: number, evidence: string) => void,
) {
  if (tokens.size >= 2) return;
  const raw = declarations.filter(
    (decl) => !decl.prop.startsWith("--") && hexesIn(decl.value).length + rgbFuncs(decl.value).length > 0,
  );
  if (raw.length < 5) return;
  const first = raw[0];
  if (!first) return;
  push("no-design-tokens", first.file, first.line, `${raw.length} raw colors, ${tokens.size} color variables`);
}

function stripComments(content: string): string {
  let out = "";
  let inBlock = false;
  for (let i = 0; i < content.length; i++) {
    if (inBlock) {
      if (content[i] === "*" && content[i + 1] === "/") {
        inBlock = false;
        i += 1;
        out += "  ";
      } else {
        out += content[i] === "\n" ? "\n" : " ";
      }
      continue;
    }
    if (content[i] === "/" && content[i + 1] === "*") {
      inBlock = true;
      i += 1;
      out += "  ";
      continue;
    }
    out += content[i];
  }
  return out;
}

function collectDeclarations(file: string, text: string): Decl[] {
  const decls: Decl[] = [];
  const pattern = /(^|[{;])\s*(--[A-Za-z0-9_-]+|[A-Za-z-]+)\s*:\s*([^;{}]+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const prop = match[2]?.toLowerCase();
    const value = match[3]?.trim();
    if (!prop || !value) continue;
    if (prop.startsWith("@")) continue;
    decls.push({
      prop,
      value,
      line: lineAt(text, match.index),
      file,
      rule: ruleIndex(text, match.index),
    });
  }
  return decls;
}

function ruleIndex(text: string, index: number): number {
  let depth = 0;
  let rules = 0;
  for (let i = 0; i < index; i++) {
    if (text[i] === "{") {
      if (depth === 0) rules += 1;
      depth += 1;
    } else if (text[i] === "}" && depth > 0) {
      depth -= 1;
    }
  }
  return rules;
}

function lineAt(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text[i] === "\n") line += 1;
  }
  return line;
}

function normalizeHex(hex: string): string | null {
  let body = hex.slice(1).toLowerCase();
  if (body.length === 3 || body.length === 4) {
    body = body
      .slice(0, 3)
      .split("")
      .map((char) => char + char)
      .join("");
  }
  if (body.length !== 6 && body.length !== 8) return null;
  return `#${body.slice(0, 6)}`;
}

function hexesIn(value: string): string[] {
  return value.match(/#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g) ?? [];
}

function rgbFuncs(value: string): string[] {
  return value.match(/(?:rgba?|hsla?)\([^)]+\)/gi) ?? [];
}

function parseHex(hex: string): Rgb | null {
  const normalized = normalizeHex(hex);
  if (!normalized) return null;
  return {
    r: Number.parseInt(normalized.slice(1, 3), 16),
    g: Number.parseInt(normalized.slice(3, 5), 16),
    b: Number.parseInt(normalized.slice(5, 7), 16),
  };
}

function parseColorToken(raw: string, tokens: Map<string, Rgb>): Rgb | null {
  const value = raw.trim().toLowerCase();
  if (value.startsWith("var(")) {
    const name = value.match(/var\(\s*(--[a-z0-9_-]+)/)?.[1];
    return name ? tokens.get(name) ?? null : null;
  }
  if (value.startsWith("#")) return parseHex(value);
  const rgb = value.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  if (rgb) return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]) };
  const hsl = value.match(/hsla?\(\s*([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%/);
  if (hsl) return hslToRgb(Number(hsl[1]), Number(hsl[2]) / 100, Number(hsl[3]) / 100);
  return NAMED[value] ?? null;
}

function colorsIn(value: string, tokens: Map<string, Rgb>): Rgb[] {
  const found: Rgb[] = [];
  for (const hex of hexesIn(value)) {
    const color = parseHex(hex);
    if (color) found.push(color);
  }
  for (const fn of rgbFuncs(value)) {
    const color = parseColorToken(fn, tokens);
    if (color) found.push(color);
  }
  for (const name of Object.keys(NAMED)) {
    if (new RegExp(`\\b${name}\\b`, "i").test(value)) {
      const color = NAMED[name];
      if (color) found.push(color);
    }
  }
  const variable = value.match(/var\(\s*(--[A-Za-z0-9_-]+)/);
  if (variable?.[1]) {
    const color = tokens.get(variable[1].toLowerCase());
    if (color) found.push(color);
  }
  return found;
}

function firstColor(value: string, tokens: Map<string, Rgb>): Rgb | null {
  return colorsIn(value, tokens)[0] ?? null;
}

function valueHasAiPurple(value: string, tokens: Map<string, Rgb>): boolean {
  if (/\b(?:indigo|violet|purple|fuchsia|magenta|blueviolet|mediumpurple|darkviolet|orchid|hotpink|deeppink)\b/i.test(value)) {
    return true;
  }
  return colorsIn(value, tokens).some((color) => {
    const hsl = hslOf(color);
    return hsl.s >= 0.28 && hsl.l >= 0.18 && hsl.l <= 0.9 && hsl.h >= 230 && hsl.h <= 335;
  });
}

function hslOf(rgb: Rgb): { h: number; s: number; l: number } {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l };
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
}

function channel(value: number): number {
  const s = value / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(rgb: Rgb): number {
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

function contrastRatio(a: Rgb, b: Rgb): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function lengthPx(value: string): number[] {
  const found: number[] = [];
  for (const match of value.matchAll(/(-?\d*\.?\d+)px\b/g)) found.push(Number(match[1]));
  for (const match of value.matchAll(/(-?\d*\.?\d+)rem\b/g)) found.push(Number(match[1]) * 16);
  return found.filter((n) => Number.isFinite(n));
}

function familiesOf(value: string): string[] {
  return value
    .split(",")
    .map((part) => {
      let name = part.trim();
      name = name.replace(
        /^(?:(?:italic|oblique|normal|bold|bolder|lighter|\d{3}|[\d.]+px|[\d.]+rem|\/[\d.]+)\s+)+/i,
        "",
      );
      return name.replace(/^['"]|['"]$/g, "").toLowerCase();
    })
    .filter((part) => part && !/^\d/.test(part) && part !== "normal" && part !== "bold");
}

function isColoredGlow(value: string): boolean {
  const layers = value.split(/,(?![^(]*\))/);
  for (const layer of layers) {
    const lengths = [...layer.matchAll(/(^|[\s])(-?\d*\.?\d+)(px|rem)?(?=$|[\s,)])/g)].map((match) =>
      match[3] === "rem" ? Number(match[2]) * 16 : Number(match[2]),
    );
    const blur = lengths[2] ?? 0;
    if (blur < 20) continue;
    if (colorsIn(layer, new Map()).some((color) => hslOf(color).s >= 0.25)) return true;
  }
  return false;
}
