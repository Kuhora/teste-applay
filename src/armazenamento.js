import { limiteDigitos, somenteDigitos } from "./formatacao.js";

const nomeBanco = "applay";
const versao = 1;
const nomeStore = "candidatos";

export async function bancoAindaNaoExiste() {
  try {
    const bancos = await indexedDB.databases?.();
    return bancos?.every(banco => banco.name !== nomeBanco) ?? false;
  } catch {
    return false;
  }
}

function prepararCandidato({ id, cpf, curriculo, ...demaisDados }) {
  const digitos = somenteDigitos(cpf);
  if (digitos.length !== limiteDigitos) throw new TypeError("O CPF deve conter 11 dígitos.");

  let anexo = null;
  if (curriculo != null) {
    const { arquivo, nome, tipo } = curriculo;
    if (!(arquivo instanceof Blob)) throw new TypeError("O currículo deve conter um arquivo.");
    const nomeArquivo = arquivo instanceof File ? arquivo.name : nome;
    if (!nomeArquivo) throw new TypeError("Informe o nome do currículo.");
    anexo = { arquivo, nome: nomeArquivo, tipo: arquivo.type || tipo || "" };
  }
  return { ...demaisDados, cpf: digitos, curriculo: anexo };
}

export function inicializarBanco(candidatosIniciais = []) {
  return new Promise((resolver, rejeitar) => {
    const abertura = indexedDB.open(nomeBanco, versao);
    let bloqueada = false;
    let erroCriacao;

    abertura.onblocked = () => {
      bloqueada = true;
      rejeitar(new DOMException("O banco está em uso em outra aba.", "InvalidStateError"));
    };

    abertura.onupgradeneeded = () => {
      const transacao = abertura.transaction;
      if (bloqueada) {
        transacao.abort();
        return;
      }
      transacao.onerror = evento => { erroCriacao ??= evento.target.error; };
      try {
        const store = abertura.result.createObjectStore(nomeStore, { keyPath: "id", autoIncrement: true });
        store.createIndex("cpf", "cpf", { unique: true });
        for (const candidato of candidatosIniciais) {
          store.add({ ...prepararCandidato(candidato), revisao: 0 });
        }
      } catch (erro) {
        erroCriacao = erro;
        transacao.abort();
      }
    };

    abertura.onerror = () => rejeitar(erroCriacao ?? abertura.error);
    abertura.onsuccess = () => {
      const banco = abertura.result;
      banco.onversionchange = () => banco.close();
      if (bloqueada) banco.close();
      else resolver(banco);
    };
  });
}

function executarTransacao(banco, modo, executar) {
  return new Promise((resolver, rejeitar) => {
    const transacao = banco.transaction(nomeStore, modo);
    let resultado;
    let erroOperacao;

    transacao.oncomplete = () => resolver(resultado);
    transacao.onerror = evento => { erroOperacao ??= evento.target.error; };
    transacao.onabort = () => rejeitar(
      erroOperacao ?? transacao.error ?? new DOMException("A transação foi abortada.", "AbortError"),
    );

    function registrar(requisicao, valorConfirmado) {
      requisicao.onsuccess = () => { resultado = valorConfirmado ?? requisicao.result; };
    }

    function abortar(erro) {
      erroOperacao = erro;
      transacao.abort();
    }

    try {
      executar(transacao.objectStore(nomeStore), registrar, abortar);
    } catch (erro) {
      abortar(erro);
    }
  });
}

export function listarCandidatos(banco) {
  return executarTransacao(banco, "readonly", (store, registrar) => registrar(store.getAll()));
}

export async function cadastrarCandidato(banco, candidato) {
  const dados = { ...prepararCandidato(candidato), revisao: 0 };
  return executarTransacao(banco, "readwrite", (store, registrar) => registrar(store.add(dados)));
}

function gravarComRevisao(banco, id, revisao, gravar) {
  return executarTransacao(banco, "readwrite", (store, registrar, abortar) => {
    const consulta = store.get(id);
    consulta.onsuccess = () => {
      if (consulta.result === undefined) {
        abortar(new DOMException("Candidato não encontrado.", "NotFoundError"));
        return;
      }
      const atual = consulta.result.revisao ?? 0;
      if (atual !== revisao) {
        abortar(new DOMException("A revisão do candidato mudou.", "ConflictError"));
        return;
      }
      try {
        gravar(store, registrar, atual);
      } catch (erro) {
        abortar(erro);
      }
    };
  });
}

export async function atualizarCandidato(banco, candidato) {
  const { id, revisao = 0 } = candidato;
  const dados = prepararCandidato(candidato);
  return gravarComRevisao(banco, id, revisao, (store, registrar, atual) => {
    const proxima = atual + 1;
    registrar(store.put({ ...dados, id, revisao: proxima }), proxima);
  });
}

export function excluirCandidato(banco, id, revisao = 0) {
  return gravarComRevisao(banco, id, revisao, (store, registrar) => registrar(store.delete(id)));
}
