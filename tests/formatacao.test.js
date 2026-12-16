import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { calcularIdade, formatarCelular, formatarCpf, normalizar, ocultarCpf, somenteDigitos } from "../src/formatacao.js";

describe("Formatação", () => {
  test("extrai dígitos e preserva zeros à esquerda", () => {
    assert.equal(somenteDigitos(" CPF: 000.482.137-80 "), "00048213780");
    assert.equal(somenteDigitos("sem números"), "");
  });

  test("formata o CPF à medida que os dígitos são inseridos", () => {
    const casos = [
      ["", ""], ["0", "0"], ["000", "000"], ["0004", "000.4"],
      ["0004821", "000.482.1"], ["0004821378", "000.482.137-8"],
      ["00048213780", "000.482.137-80"],
    ];
    for (const [entrada, esperado] of casos) assert.equal(formatarCpf(entrada), esperado, entrada);
  });

  test("formata o celular à medida que os dígitos são inseridos", () => {
    const casos = [
      ["", ""], ["0", "(0"], ["00", "(00"], ["009", "(00) 9"],
      ["0099999", "(00) 99999"], ["00999990", "(00) 99999-0"],
      ["00999990001", "(00) 99999-0001"],
    ];
    for (const [entrada, esperado] of casos) assert.equal(formatarCelular(entrada), esperado, entrada);
  });

  test("exibe somente o segundo grupo de um CPF completo", () => {
    assert.equal(ocultarCpf("00048213780"), "***.482.***-**");
    assert.equal(ocultarCpf("0004"), "***.***.***-**");
  });

  test("remove acentos e espaços externos e converte para minúsculas", () => {
    assert.equal(normalizar("  ÁLVARO GonÇALVES  "), "alvaro goncalves");
  });
});

describe("Cálculo da idade", () => {
  test("considera o aniversário antes, no dia e depois", () => {
    assert.equal(calcularIdade("2009-12-16", "2026-12-15"), 16);
    assert.equal(calcularIdade("2009-12-16", "2026-12-16"), 17);
    assert.equal(calcularIdade("2009-12-16", "2026-12-17"), 17);
  });

  test("considera 29 de fevereiro no ano bissexto e 1º de março no ano comum", () => {
    assert.equal(calcularIdade("2008-02-29", "2024-02-28"), 15);
    assert.equal(calcularIdade("2008-02-29", "2024-02-29"), 16);
    assert.equal(calcularIdade("2008-02-29", "2025-02-28"), 16);
    assert.equal(calcularIdade("2008-02-29", "2025-03-01"), 17);
  });
});
