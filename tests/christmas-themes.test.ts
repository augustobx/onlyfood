import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  isChristmasTheme,
  isDarkStoreTheme,
  isNexoTheme,
  STORE_THEME_IDS,
  usesStandaloneNavbar,
} from "@/lib/store-themes";

describe("Christmas store themes", () => {
  it("registers all three Christmas themes alongside existing themes", () => {
    expect(STORE_THEME_IDS).toContain("NEXO_NAVIDAD");
    expect(STORE_THEME_IDS).toContain("NAVIDAD_CLARO");
    expect(STORE_THEME_IDS).toContain("NAVIDAD_OSCURO");
    expect(STORE_THEME_IDS).toContain("NEXO");
    expect(STORE_THEME_IDS).toContain("HALLOWEEN");
  });

  it("classifies Nexo, Christmas, dark, and standalone navbar behavior accurately", () => {
    expect(isNexoTheme("NEXO")).toBe(true);
    expect(isNexoTheme("NEXO_NAVIDAD")).toBe(true);
    expect(isNexoTheme("NAVIDAD_CLARO")).toBe(false);
    expect(isNexoTheme("NAVIDAD_OSCURO")).toBe(false);

    expect(isChristmasTheme("NEXO_NAVIDAD")).toBe(true);
    expect(isChristmasTheme("NAVIDAD_CLARO")).toBe(true);
    expect(isChristmasTheme("NAVIDAD_OSCURO")).toBe(true);
    expect(isChristmasTheme("NEXO")).toBe(false);

    expect(isDarkStoreTheme("NAVIDAD_OSCURO")).toBe(true);
    expect(isDarkStoreTheme("NAVIDAD_CLARO")).toBe(false);
    expect(isDarkStoreTheme("NEXO_NAVIDAD")).toBe(false);
    expect(isDarkStoreTheme("URBAN_DARK")).toBe(true);
    expect(isDarkStoreTheme("HALLOWEEN")).toBe(true);

    expect(usesStandaloneNavbar("NAVIDAD_CLARO")).toBe(true);
    expect(usesStandaloneNavbar("NAVIDAD_OSCURO")).toBe(true);
    expect(usesStandaloneNavbar("NEXO_NAVIDAD")).toBe(false);
    expect(usesStandaloneNavbar("NEXO")).toBe(false);
  });

  it("wires CSS scopes, checkout contrast vars, and admin-settings enum validation", () => {
    const christmasCss = fs.readFileSync(
      path.join(process.cwd(), "app/christmas-theme.css"),
      "utf8"
    );
    const globalsCss = fs.readFileSync(
      path.join(process.cwd(), "app/globals.css"),
      "utf8"
    );
    const adminSettings = fs.readFileSync(
      path.join(process.cwd(), "app/actions/admin-settings.ts"),
      "utf8"
    );

    expect(christmasCss).toContain('[data-store-theme="nexo_navidad"]');
    expect(christmasCss).toContain('[data-store-theme="navidad_claro"]');
    expect(christmasCss).toContain('[data-store-theme="navidad_oscuro"]');
    expect(christmasCss).toContain("prefers-reduced-motion: reduce");

    const decorationsTsx = fs.readFileSync(
      path.join(process.cwd(), "components/store/ChristmasDecorations.tsx"),
      "utf8"
    );
    expect(decorationsTsx).toContain("ChristmasStringLights");
    expect(decorationsTsx).toContain("ChristmasReindeer");
    expect(decorationsTsx).toContain("ChristmasElf");
    expect(decorationsTsx).toContain("ChristmasSnowCanvas");
    expect(decorationsTsx).toContain("SantaSleighFlyover");
    expect(decorationsTsx).toContain("ChristmasForestSilhouette");
    expect(decorationsTsx).toContain("SantaHatBadge");
    expect(decorationsTsx).toContain("triggerChristmasConfetti");
    expect(decorationsTsx).toContain("triggerChristmasSparkleFromEvent");

    expect(globalsCss).toContain('@import "./christmas-theme.css";');
    expect(globalsCss).toContain('[data-store-theme="nexo_navidad"] .checkout-page');
    expect(globalsCss).toContain('[data-store-theme="navidad_claro"] .checkout-page');
    expect(globalsCss).toContain('[data-store-theme="navidad_oscuro"] .checkout-page');

    expect(adminSettings).toContain("STORE_THEME_IDS");
  });
});
