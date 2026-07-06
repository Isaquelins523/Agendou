import { describe, expect, it } from "vitest";
import { randomSlugSuffix, slugify } from "./slugify.js";

describe("slugify", () => {
  it("converte espaços e maiúsculas em um slug minúsculo com hífens", () => {
    expect(slugify("Barbearia do Zé")).toBe("barbearia-do-ze");
  });

  it("remove caracteres especiais", () => {
    expect(slugify("Salão & Cia. 100%")).toBe("salao-cia-100");
  });

  it("remove hífens duplicados nas bordas", () => {
    expect(slugify("  -- Espaços nas bordas -- ")).toBe("espacos-nas-bordas");
  });
});

describe("randomSlugSuffix", () => {
  it("gera uma string apenas com letras minúsculas e números, no tamanho pedido", () => {
    const suffix = randomSlugSuffix(6);
    expect(suffix).toMatch(/^[a-z0-9]{6}$/);
  });

  it("usa o tamanho padrão de 4 caracteres quando não especificado", () => {
    expect(randomSlugSuffix()).toHaveLength(4);
  });
});
