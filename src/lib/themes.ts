export type ThemeId =
  | "obsidian-dark"
  | "nord"
  | "catppuccin"
  | "tokyo-night"
  | "rose-pine"
  | "obsidian-light";

export type AccentId =
  | "violet"
  | "indigo"
  | "emerald"
  | "rose"
  | "amber"
  | "cyan";

export type FontFamilyId = "sans" | "serif" | "mono";
export type FontSizeId = "sm" | "md" | "lg";
export type EditorWidthId = "centered" | "full";

export interface AppearanceSettings {
  theme: ThemeId;
  accent: AccentId;
  fontFamily: FontFamilyId;
  fontSize: FontSizeId;
  editorWidth: EditorWidthId;
}

export interface ThemePreset {
  id: ThemeId;
  name: string;
  description: string;
  isDark: boolean;
  swatches: {
    bg: string;
    sidebar: string;
    text: string;
    border: string;
  };
}

export interface AccentPreset {
  id: AccentId;
  name: string;
  hex: string;
  hover: string;
  soft: string;
  tint: string;
}

export const THEMES: ThemePreset[] = [
  {
    id: "obsidian-dark",
    name: "Obsidian Dark",
    description: "Clásico oscuro minimalista",
    isDark: true,
    swatches: {
      bg: "#1e1e1e",
      sidebar: "#252525",
      text: "#dcddde",
      border: "#333333",
    },
  },
  {
    id: "nord",
    name: "Midnight Nord",
    description: "Tonos árticos serenos",
    isDark: true,
    swatches: {
      bg: "#242933",
      sidebar: "#2e3440",
      text: "#eceff4",
      border: "#3b4252",
    },
  },
  {
    id: "catppuccin",
    name: "Catppuccin Mocha",
    description: "Contraste suave pastel",
    isDark: true,
    swatches: {
      bg: "#1e1e2e",
      sidebar: "#181825",
      text: "#cdd6f4",
      border: "#313244",
    },
  },
  {
    id: "tokyo-night",
    name: "Tokyo Night",
    description: "Azul nocturno de alto foco",
    isDark: true,
    swatches: {
      bg: "#1a1b26",
      sidebar: "#16161e",
      text: "#c0caf5",
      border: "#292e42",
    },
  },
  {
    id: "rose-pine",
    name: "Rosé Pine",
    description: "Cálido editorial nocturno",
    isDark: true,
    swatches: {
      bg: "#191724",
      sidebar: "#1f1d2e",
      text: "#e0def4",
      border: "#2a273f",
    },
  },
  {
    id: "obsidian-light",
    name: "Obsidian Light",
    description: "Claro limpio de papel",
    isDark: false,
    swatches: {
      bg: "#ffffff",
      sidebar: "#f4f5f7",
      text: "#1f2328",
      border: "#dfe3e8",
    },
  },
];

export const ACCENTS: AccentPreset[] = [
  {
    id: "violet",
    name: "Violeta",
    hex: "#7c3aed",
    hover: "#6d28d9",
    soft: "#a78bfa",
    tint: "rgba(124, 58, 237, 0.16)",
  },
  {
    id: "indigo",
    name: "Índigo",
    hex: "#4f46e5",
    hover: "#4338ca",
    soft: "#818cf8",
    tint: "rgba(79, 70, 229, 0.16)",
  },
  {
    id: "emerald",
    name: "Esmeralda",
    hex: "#10b981",
    hover: "#059669",
    soft: "#34d399",
    tint: "rgba(16, 185, 129, 0.16)",
  },
  {
    id: "rose",
    name: "Rosa",
    hex: "#e11d48",
    hover: "#be123c",
    soft: "#fb7185",
    tint: "rgba(225, 29, 72, 0.16)",
  },
  {
    id: "amber",
    name: "Ámbar",
    hex: "#d97706",
    hover: "#b45309",
    soft: "#fbbf24",
    tint: "rgba(217, 119, 6, 0.16)",
  },
  {
    id: "cyan",
    name: "Cian",
    hex: "#0891b2",
    hover: "#0e7490",
    soft: "#22d3ee",
    tint: "rgba(8, 145, 178, 0.16)",
  },
];

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: "obsidian-dark",
  accent: "violet",
  fontFamily: "sans",
  fontSize: "md",
  editorWidth: "centered",
};

const STORAGE_KEY = "mymarkdownvault.appearance.v1";

export function loadAppearance(): AppearanceSettings {
  if (typeof window === "undefined") return DEFAULT_APPEARANCE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<AppearanceSettings>;
    return {
      theme: THEMES.some((t) => t.id === parsed.theme)
        ? (parsed.theme as ThemeId)
        : DEFAULT_APPEARANCE.theme,
      accent: ACCENTS.some((a) => a.id === parsed.accent)
        ? (parsed.accent as AccentId)
        : DEFAULT_APPEARANCE.accent,
      fontFamily:
        parsed.fontFamily === "sans" ||
        parsed.fontFamily === "serif" ||
        parsed.fontFamily === "mono"
          ? parsed.fontFamily
          : DEFAULT_APPEARANCE.fontFamily,
      fontSize:
        parsed.fontSize === "sm" ||
        parsed.fontSize === "md" ||
        parsed.fontSize === "lg"
          ? parsed.fontSize
          : DEFAULT_APPEARANCE.fontSize,
      editorWidth:
        parsed.editorWidth === "centered" || parsed.editorWidth === "full"
          ? parsed.editorWidth
          : DEFAULT_APPEARANCE.editorWidth,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function saveAppearance(settings: AppearanceSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignoramos errores de cuota o modo privado
  }
}

export function applyAppearanceToDocument(settings: AppearanceSettings): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const themePreset =
    THEMES.find((t) => t.id === settings.theme) ?? THEMES[0];
  const accentPreset =
    ACCENTS.find((a) => a.id === settings.accent) ?? ACCENTS[0];

  root.setAttribute("data-theme", themePreset.id);
  root.setAttribute("data-font", settings.fontFamily);
  root.setAttribute("data-font-size", settings.fontSize);
  root.setAttribute("data-editor-width", settings.editorWidth);

  if (themePreset.isDark) {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }

  root.style.setProperty("--accent", accentPreset.hex);
  root.style.setProperty("--accent-hover", accentPreset.hover);
  root.style.setProperty("--accent-soft", accentPreset.soft);
  root.style.setProperty("--accent-tint", accentPreset.tint);
}
