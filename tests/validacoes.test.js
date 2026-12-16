import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, test } from "node:test";
import { cpfValido, limitesNascimento, validarCandidato, validarCurriculo, validarNascimento } from "../src/validacoes.js";

const referencia = "2026-12-16";
const opcoes = {
  sexos: ["Feminino", "Masculino"],
  habilidades: ["HTML", "CSS", "JS", "Bootstrap"],
  status: ["Cadastrado", "Em análise", "Entrevista", "Aprovado", "Reprovado"],
};
const candidato = {
  cpf: "000.482.137-80",
  nome: "Ana Silva",
  celular: "(00) 99999-0001",
  email: "ana+teste@example.com",
  nascimento: "1995-03-14",
  sexo: "Feminino",
  habilidades: ["Bootstrap"],
  status: "Cadastrado",
  observacoes: "",
};

function validarFormulario(alteracoes = {}) {
  return validarCandidato({ ...candidato, ...alteracoes }, { opcoes, referencia });
}

describe("CPF", () => {
  test("aceita dígitos verificadores válidos, inclusive com zeros à esquerda", () => {
    assert.equal(cpfValido("12345678909"), true);
    assert.equal(cpfValido("00048213780"), true);
  });

  test("rejeita cada dígito verificador incorreto", () => {
    assert.equal(cpfValido("00048213799"), false, "primeiro verificador");
    assert.equal(cpfValido("00048213781"), false, "segundo verificador");
  });

  test("rejeita sequências repetidas e quantidades incorretas de dígitos", () => {
    for (const cpf of ["00000000000", "11111111111", "0004821378", "000482137800"]) {
      assert.equal(cpfValido(cpf), false, cpf);
    }
  });
});

describe("Nascimento", () => {
  test("distingue campo vazio de data inválida", () => {
    assert.equal(validarNascimento("", referencia), "Informe a data de nascimento.");
    for (const data of ["2000-02-30", "1900-02-29", "2026-12-17", "0000-01-01", "10000-01-01", "16/12/2009"]) {
      assert.equal(validarNascimento(data, referencia), "Data de nascimento inválida.", data);
    }
  });

  test("aceita 29 de fevereiro em ano bissexto", () => {
    assert.equal(validarNascimento("2000-02-29", referencia), "");
  });

  test("exige 17 anos completos", () => {
    assert.equal(validarNascimento("2009-12-16", referencia), "");
    assert.equal(validarNascimento("2009-12-17", referencia), "O candidato deve ter pelo menos 17 anos.");
  });

  test("aceita 120 anos até a véspera do aniversário de 121", () => {
    for (const data of ["1906-12-16", "1906-06-12", "1905-12-17"]) {
      assert.equal(validarNascimento(data, referencia), "", data);
    }
    for (const data of ["1905-12-16", "0001-01-01"]) {
      assert.equal(validarNascimento(data, referencia), "Verifique a data de nascimento informada.", data);
    }
  });

  test("mantém os limites do formulário alinhados à validação, inclusive perto de 29 de fevereiro", () => {
    const casos = [
      ["2026-12-16", "1905-12-17", "2009-12-16", "1905-12-16", "2009-12-17"],
      ["2024-02-29", "1903-03-01", "2007-02-28", "1903-02-28", "2007-03-01"],
      ["2025-02-28", "1904-02-29", "2008-02-28", "1904-02-28", "2008-02-29"],
    ];
    for (const [hoje, min, max, anterior, posterior] of casos) {
      assert.deepEqual(limitesNascimento(hoje), { min, max }, hoje);
      for (const data of [min, max]) assert.equal(validarNascimento(data, hoje), "", data);
      assert.equal(validarNascimento(anterior, hoje), "Verifique a data de nascimento informada.", anterior);
      assert.equal(validarNascimento(posterior, hoje), "O candidato deve ter pelo menos 17 anos.", posterior);
    }
  });
});

describe("Formulário de candidato", () => {
  test("rejeita CPF preenchido com dígito verificador inválido", () => {
    assert.equal(validarFormulario({ cpf: "000.482.137-81" }).erros.cpf, "CPF inválido.");
  });

  test("aceita Bootstrap como única habilidade e normaliza CPF e celular", () => {
    const { dados, erros } = validarFormulario();
    assert.deepEqual(erros, {});
    assert.deepEqual(dados, { ...candidato, cpf: "00048213780", celular: "00999990001" });
  });

  test("aponta todos os campos obrigatórios vazios", () => {
    const { erros } = validarFormulario({
      cpf: "", nome: "", celular: "", email: "", nascimento: "", sexo: "", habilidades: [], status: "",
    });
    assert.deepEqual(Object.keys(erros).sort(), [
      "celular", "cpf", "email", "habilidades", "nascimento", "nome", "sexo", "status",
    ]);
  });

  test("exige sobrenome", () => {
    assert.equal(validarFormulario({ nome: "Ana" }).erros.nome, "Informe nome e sobrenome.");
  });

  test("aceita nomes acentuados, compostos, com hífen e com apóstrofos", () => {
    for (const nome of ["Maria José da Silva", "Ana-Clara Souza", "João D'Ávila", "Luísa D’Ávila"]) {
      assert.deepEqual(validarFormulario({ nome }).erros, {}, nome);
    }
  });

  test("normaliza os espaços do nome e das extremidades do e-mail e das observações", () => {
    const { dados, erros } = validarFormulario({
      nome: "  Ana   Cláudia  Silva ", email: " ana@example.com ", observacoes: "  Texto de teste  ",
    });
    assert.deepEqual(erros, {});
    assert.equal(dados.nome, "Ana Cláudia Silva");
    assert.equal(dados.email, "ana@example.com");
    assert.equal(dados.observacoes, "Texto de teste");
  });

  test("rejeita celular curto ou com número local que não começa por 9", () => {
    for (const celular of ["(00) 9999-0001", "(00) 89999-0001"]) {
      assert.equal(validarFormulario({ celular }).erros.celular, "Informe um celular válido com DDD.");
    }
  });

  test("aceita e-mail com subdomínio e rejeita endereços malformados", () => {
    assert.deepEqual(validarFormulario({ email: "ana.teste+triagem@rh.example.com" }).erros, {});
    for (const email of ["ana.example.com", "ana@exemplo", "ana..teste@example.com"]) {
      assert.equal(validarFormulario({ email }).erros.email, "Informe um e-mail válido.", email);
    }
  });

  test("exige pelo menos uma habilidade e rejeita opções desconhecidas", () => {
    assert.equal(validarFormulario({ habilidades: [] }).erros.habilidades, "Selecione pelo menos uma habilidade.");
    const { erros } = validarFormulario({ habilidades: ["Bootstrap", "Outra"], sexo: "Outro", status: "Outro" });
    assert.deepEqual(erros, {
      sexo: "Selecione uma opção de sexo válida.",
      habilidades: "Selecione apenas habilidades disponíveis.",
      status: "Selecione um status válido.",
    });
  });
});

describe("Currículo", () => {
  const tipoPdf = "application/pdf";
  const invalido = "Selecione um arquivo PDF válido.";

  test("permite cadastro sem arquivo", async () => {
    assert.equal(await validarCurriculo(null), "");
  });

  test("aceita o PDF demonstrativo do projeto", async () => {
    const conteudo = await readFile(new URL("../assets/curriculo.pdf", import.meta.url));
    const arquivo = new File([conteudo], "curriculo.pdf", { type: tipoPdf });
    assert.equal(await validarCurriculo(arquivo), "");
  });

  test("rejeita extensão e MIME incompatíveis", async () => {
    const conteudo = "%PDF-1.7\n%%EOF\n";
    assert.equal(await validarCurriculo(new File([conteudo], "curriculo.txt", { type: tipoPdf })), invalido);
    assert.equal(await validarCurriculo(new File([conteudo], "curriculo.pdf", { type: "text/plain" })), invalido);
  });

  test("rejeita assinatura inválida, arquivo truncado e ausência do marcador final", async () => {
    for (const conteudo of ["%XYZ-1.7\n%%EOF\n", "%PDF-", "%PDF-1.7\n1 0 obj\nendobj\n"]) {
      const arquivo = new File([conteudo], "curriculo.pdf", { type: tipoPdf });
      assert.equal(await validarCurriculo(arquivo), invalido, JSON.stringify(conteudo));
    }
  });

  test("aceita exatamente 5 MiB e rejeita um byte a mais", async () => {
    const cabecalho = "%PDF-1.7\n";
    const marcador = "\n%%EOF\n";
    const tamanho = 5 * 1024 * 1024;
    const preenchimento = new Uint8Array(tamanho - cabecalho.length - marcador.length);
    const arquivo = new File([cabecalho, preenchimento, marcador], "curriculo.pdf", { type: tipoPdf });
    const maior = new File([arquivo, "\n"], arquivo.name, { type: tipoPdf });
    assert.equal(arquivo.size, tamanho);
    assert.equal(maior.size, tamanho + 1);
    assert.equal(await validarCurriculo(arquivo), "");
    assert.equal(await validarCurriculo(maior), "O arquivo deve ter no máximo 5 MB.");
  });
});
