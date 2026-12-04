/**
 * Theme checks for Find AI Slop. Each rule is a concrete CSS test, not a vibe score.
 *
 * Sources:
 * - bergside/awesome-design-skills
 *   https://github.com/bergside/awesome-design-skills
 *   Semantic tokens over raw values, a 4/8 spacing scale, a limited palette,
 *   and "avoid low contrast text" / "avoid inconsistent spacing rhythm"
 *   (impeccable, clean, gradient, glassmorphism, and shadcn skills).
 * - nextlevelbuilder/ui-ux-pro-max-skill
 *   https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
 *   "AI purple/pink gradients" as an anti-pattern (ui-reasoning.csv),
 *   4.5:1 text contrast, semantic color tokens instead of raw hex,
 *   a 4/8dp spacing rhythm, and consistent elevation instead of random glow
 *   (quick-reference.md, pro-rules.md).
 */

export type ThemeSeverity = "high" | "medium" | "low";

export type ThemeRule = {
  id: string;
  title: string;
  severity: ThemeSeverity;
  why: string;
  detect: string;
  fix: string;
};

export const THEME_RULES: ThemeRule[] = [
  {
    id: "ai-purple-gradient",
    title: "Default purple gradient",
    severity: "high",
    why: "Indigo, violet, and pink gradients are the default AI landing-page look. ui-ux-pro-max lists \"AI purple/pink gradients\" as an anti-pattern, and the awesome-design-skills gradient skill treats purple (#990FFA) plus pink (#E60076) as a generic gradient palette.",
    detect:
      "A gradient (linear, radial, conic, or Tailwind from/via/to-indigo|violet|purple|fuchsia|pink) whose stops sit in the indigo-to-pink hue range, including #6366F1.",
    fix: "Pick one product color and use a flat fill or a subtle same-hue shift. Drop the purple-to-pink wash.",
  },
  {
    id: "tailwind-default-palette",
    title: "Overused Tailwind palette",
    severity: "medium",
    why: "A stack of untouched Tailwind 500 colors (indigo, violet, purple, blue, pink) means the theme never left the framework defaults.",
    detect:
      "Four or more exact default Tailwind palette hexes, especially indigo-500 #6366F1, violet-500 #8B5CF6, purple-500 #A855F7, and blue-500 #3B82F6.",
    fix: "Replace the default scale with a short custom palette stored in CSS variables.",
  },
  {
    id: "too-many-colors",
    title: "Too many colors",
    severity: "medium",
    why: "The clean and minimal skills ask for a limited palette. A theme with many unrelated hues looks generated, not designed.",
    detect: "More than 8 distinct chromatic colors, grouped by hue, outside neutrals.",
    fix: "Keep one primary, one accent, and neutral surfaces. Map the rest to those roles.",
  },
  {
    id: "inconsistent-spacing",
    title: "Inconsistent spacing scale",
    severity: "medium",
    why: "Both skills specify a 4/8 spacing rhythm (4, 8, 12, 16, 24, 32). Off-grid padding and gaps break that rhythm.",
    detect:
      "padding, margin, or gap values in px/rem that are not on a 4px grid (1px and 2px hairlines are allowed).",
    fix: "Snap spacing to 4, 8, 12, 16, 24, 32, 48, or 64 and use those as variables.",
  },
  {
    id: "random-border-radii",
    title: "Random border radii",
    severity: "medium",
    why: "The design skills use a small radius set (about 4, 8, 12, 16). A handful of unrelated radii looks accidental.",
    detect:
      "border-radius values outside 0, 2, 4, 6, 8, 12, 16, 24, pill (999/9999), and 50% or 100%.",
    fix: "Pick two radii, such as 8px for controls and 16px for cards, and delete the rest.",
  },
  {
    id: "low-contrast-text",
    title: "Low contrast text",
    severity: "high",
    why: "ui-ux-pro-max requires 4.5:1 for normal text. The awesome-design-skills \"don't\" list says to avoid low-contrast text and gray-on-gray.",
    detect:
      "A color declaration below 4.5:1 against its background, or a mid-gray text color that fails 4.5:1 on white.",
    fix: "Darken body text toward the surface's on-color until it clears 4.5:1. Do not leave gray-400 text on white.",
  },
  {
    id: "default-system-font",
    title: "Default Inter or system font",
    severity: "medium",
    why: "Inter alone, or the stock system sans stack, is the unset AI font choice. The design skills pair a real display face with a body face.",
    detect:
      "Every font-family in the CSS is Inter and/or a generic system face (system-ui, Segoe UI, Helvetica, Arial, Roboto, sans-serif) with no other family.",
    fix: "Set a brand face for headings or body, and keep a system font only as the fallback.",
  },
  {
    id: "glass-glow-overuse",
    title: "Glassmorphism and glow overuse",
    severity: "medium",
    why: "One frosted panel can be a style. Repeated backdrop blur and large colored shadows are the generic glow treatment both skill sets warn against when decoration replaces hierarchy.",
    detect:
      "Two or more backdrop-filter blurs, Tailwind backdrop-blur utilities, or box-shadows with a 20px+ colored blur.",
    fix: "Keep at most one blur surface. Use a small neutral shadow scale (for example 1px, 4px, 12px) instead of colored glow.",
  },
  {
    id: "no-design-tokens",
    title: "No design tokens",
    severity: "high",
    why: "Both sources say to prefer semantic tokens and CSS variables over raw hex in components. A stylesheet full of loose colors has no theme to reuse.",
    detect:
      "Fewer than two color custom properties, while five or more raw hex, rgb, or hsl colors are used on other declarations.",
    fix: "Define --color-primary, --color-surface, and --color-text on :root, and point the other rules at those variables.",
  },
];

export function themeRule(id: string): ThemeRule {
  const rule = THEME_RULES.find((item) => item.id === id);
  if (!rule) throw new Error(`Unknown theme rule: ${id}`);
  return rule;
}
