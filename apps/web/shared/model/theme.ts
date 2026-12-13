export const THEMES = ["light", "dark", "system"] as const;
export const INTERFACE_STYLES = ["campus", "classic"] as const;
export type InterfaceStyle = (typeof INTERFACE_STYLES)[number];
export const DEFAULT_INTERFACE_STYLE: InterfaceStyle = "campus";
export const INTERFACE_STYLE_STORAGE_KEY = "interface-style";
export const THEME_PRESETS = ["default", "azure", "cobalt", "graphite", "lagoon", "ink", "ochre", "sepia"] as const;

export type Theme = (typeof THEMES)[number];
export type ThemePreset = (typeof THEME_PRESETS)[number];

export const THEME_STORAGE_KEY = "theme";
export const THEME_PRESET_STORAGE_KEY = "theme-preset";
