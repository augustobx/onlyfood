export const STORE_THEME_IDS = [
  "ORIGINAL",
  "NEXO",
  "NEXO_NAVIDAD",
  "NAVIDAD_CLARO",
  "NAVIDAD_OSCURO",
  "URBAN_DARK",
  "FAST_NEO",
  "CLEAN_BOUTIQUE",
  "FRESH_MARKET",
  "RETRO_DINER",
  "COMIC_FOOD_POP",
  "ARCADE_KITCHEN",
  "SUSHI_ZEN",
  "HALLOWEEN",
] as const;

export type StoreThemeId = (typeof STORE_THEME_IDS)[number];

const DARK_STORE_THEMES = new Set<string>([
  "URBAN_DARK",
  "HALLOWEEN",
  "SUSHI_ZEN",
  "ARCADE_KITCHEN",
  "NAVIDAD_OSCURO",
  "NEXO_NAVIDAD",
]);

const STANDALONE_NAVBAR_THEMES = new Set<string>([
  "URBAN_DARK",
  "FAST_NEO",
  "CLEAN_BOUTIQUE",
  "FRESH_MARKET",
  "RETRO_DINER",
  "COMIC_FOOD_POP",
  "ARCADE_KITCHEN",
  "SUSHI_ZEN",
  "HALLOWEEN",
  "NAVIDAD_CLARO",
  "NAVIDAD_OSCURO",
]);

export function isNexoTheme(theme?: string | null): boolean {
  return theme === "NEXO" || theme === "NEXO_NAVIDAD";
}

export function isChristmasTheme(theme?: string | null): boolean {
  return (
    theme === "NEXO_NAVIDAD" ||
    theme === "NAVIDAD_CLARO" ||
    theme === "NAVIDAD_OSCURO"
  );
}

export function isDarkStoreTheme(theme?: string | null): boolean {
  return Boolean(theme && DARK_STORE_THEMES.has(theme));
}

export function usesStandaloneNavbar(theme?: string | null): boolean {
  return Boolean(theme && STANDALONE_NAVBAR_THEMES.has(theme));
}
