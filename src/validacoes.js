import { calcularIdade, limiteDigitos, somenteDigitos } from "./formatacao.js";

const limitePdf = 5 * 1024 * 1024;
const erroPdf = "Selecione um arquivo PDF válido.";

export function cpfValido(cpf) {
  if (cpf.length !== limiteDigitos || !/^\d+$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;

  for (const posicao of [9, 10]) {
    let soma = 0;
    for (let indice = 0; indice < posicao; indice++) {
      soma += Number(cpf[indice]) * (posicao + 1 - indice);
    }
    const resto = soma % 11;
    if (Number(cpf[posicao]) !== (resto < 2 ? 0 : 11 - resto)) return false;
  }
  return true;
}

function dataExistente(data) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const [ano, mes, dia] = data.split("-").map(Number);
  const bissexto = ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0);
  const diasPorMes = [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return ano > 0 && dia >= 1 && dia <= diasPorMes[mes - 1];
}

export function validarNascimento(nascimento, referencia) {
  if (!nascimento) return "Informe a data de nascimento.";
  if (!dataExistente(nascimento) || nascimento > referencia) return "Data de nascimento inválida.";
  if (calcularIdade(nascimento, referencia) < 17) return "O candidato deve ter pelo menos 17 anos.";
  return "";
}

function emailValido(email) {
  const [local, dominio, excedente] = email.split("@");
  if (!dominio || excedente !== undefined) return false;
  const partesDominio = dominio.split(".");
  return local.split(".").every(parte => /^[a-z0-9!#$%&'*+\/=?^_`{|}~-]+$/i.test(parte))
    && partesDominio.length >= 2
    && partesDominio.every(parte => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(parte));
}

export function validarCandidato(entrada, { candidatos, idEdicao, opcoes, referencia }) {
  const dados = {
    cpf: somenteDigitos(entrada.cpf),
    nome: entrada.nome.trim().replace(/\s+/g, " "),
    celular: somenteDigitos(entrada.celular),
    email: entrada.email.trim(),
    nascimento: entrada.nascimento,
    sexo: entrada.sexo,
    habilidades: [...new Set(entrada.habilidades)],
    status: entrada.status,
    observacoes: entrada.observacoes.trim(),
  };
  const erros = {};

  if (!entrada.cpf.trim()) erros.cpf = "Informe o CPF.";
  else if (!cpfValido(dados.cpf)) erros.cpf = "CPF inválido.";
  else if (candidatos.some(candidato => candidato.id !== idEdicao && somenteDigitos(candidato.cpf) === dados.cpf)) {
    erros.cpf = "Este CPF já está cadastrado.";
  }

  const partesNome = dados.nome.split(" ");
  const componenteNome = /^\p{L}[\p{L}\p{M}]*(?:[-'’]\p{L}[\p{L}\p{M}]*)*$/u;
  if (!dados.nome) erros.nome = "Informe o nome completo.";
  else if (partesNome.length < 2 || partesNome.some(parte => !componenteNome.test(parte))) {
    erros.nome = "Informe nome e sobrenome.";
  }

  if (!entrada.celular.trim()) erros.celular = "Informe o celular.";
  else if (!/^\d{2}9\d{8}$/.test(dados.celular)) erros.celular = "Informe um celular válido com DDD.";

  if (!dados.email) erros.email = "Informe o e-mail.";
  else if (!emailValido(dados.email)) erros.email = "Informe um e-mail válido.";

  const erroNascimento = validarNascimento(dados.nascimento, referencia);
  if (erroNascimento) erros.nascimento = erroNascimento;
  if (!opcoes.sexos.includes(dados.sexo)) erros.sexo = "Selecione uma opção de sexo válida.";
  if (!dados.habilidades.length) erros.habilidades = "Selecione pelo menos uma habilidade.";
  else if (dados.habilidades.some(habilidade => !opcoes.habilidades.includes(habilidade))) {
    erros.habilidades = "Selecione apenas habilidades disponíveis.";
  }
  if (!opcoes.status.includes(dados.status)) erros.status = "Selecione um status válido.";

  return { dados, erros };
}

export async function validarCurriculo(arquivo) {
  if (!arquivo) return "";
  if (arquivo.size > limitePdf) return "O arquivo deve ter no máximo 5 MB.";
  if (!/\.pdf$/i.test(arquivo.name) || arquivo.type !== "application/pdf" || arquivo.size < 5) return erroPdf;

  try {
    return await arquivo.slice(0, 5).text() === "%PDF-" ? "" : erroPdf;
  } catch {
    return erroPdf;
  }
}
