import { describe, expect, it } from "vitest";
import { t } from "./i18n";

describe("i18n", () => {
  it("interpola variáveis", () => {
    expect(t("home.greeting", { name: "Ana" })).toBe("Olá, Ana!");
  });

  it("variável ausente vira vazio, sem quebrar", () => {
    expect(t("home.greeting")).toBe("Olá, !");
  });
});
