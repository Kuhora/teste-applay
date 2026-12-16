import { etapas, iniciarLista } from "./listagem.js";
import {
  dataCivilAtual, formatarCelular, formatarCpf, limiteDigitos, mostrarCurriculo, mostrarHabilidades,
  nascimentoComIdade, ocultarCpf, somenteDigitos,
} from "./formatacao.js";
import { limitesNascimento, validarCandidato, validarCurriculo } from "./validacoes.js";
import {
  atualizarCandidato, bancoAindaNaoExiste, cadastrarCandidato, excluirCandidato, inicializarBanco,
  listarCandidatos as carregarCandidatosDoBanco,
} from "./armazenamento.js";

const candidatosIniciais = [
  {
    id: 1,
    cpf: "00048213780",
    nome: "Marina Lopes",
    celular: "00999990001",
    email: "marina@example.com",
    sexo: "Feminino",
    nascimento: "1995-03-14",
    habilidades: ["HTML", "CSS", "Bootstrap"],
    status: "Em análise",
    observacoes: "Disponível para entrevistas no período da tarde.",
    atualizado: "15/12/2026",
  },
  {
    id: 2,
    cpf: "00051364239",
    nome: "Rafael Costa",
    celular: "00999990002",
    email: "rafael@example.com",
    sexo: "Masculino",
    nascimento: "1992-07-27",
    habilidades: ["HTML", "CSS", "JS"],
    status: "Entrevista",
    observacoes: "",
    atualizado: "15/12/2026",
  },
  {
    id: 3,
    cpf: "00054485142",
    nome: "Beatriz Souza",
    celular: "00999990003",
    email: "beatriz@example.com",
    sexo: "Feminino",
    nascimento: "1998-11-09",
    habilidades: ["CSS", "JS"],
    status: "Cadastrado",
    observacoes: "",
    atualizado: "15/12/2026",
  },
];
const candidatos = [];

const modalCandidato = document.getElementById("modalCandidato");
const formulario = document.getElementById("formularioCandidato");
const campos = formulario.elements;
const preencherMascaras = {
  cpf: aplicarMascara(campos.cpf, formatarCpf),
  celular: aplicarMascara(campos.celular, formatarCelular),
};
const opcoesHabilidades = formulario.querySelectorAll('[name="habilidades"]');
const opcoes = {
  sexos: [...campos.sexo.options].map(opcao => opcao.value).filter(Boolean),
  habilidades: [...opcoesHabilidades].map(opcao => opcao.value),
  status: etapas,
};
const controlesValidacao = {
  cpf: [campos.cpf],
  nome: [campos.nome],
  celular: [campos.celular],
  email: [campos.email],
  nascimento: [campos.nascimento],
  sexo: [campos.sexo],
  habilidades: opcoesHabilidades,
  status: [campos.status],
};
let tentouSalvar = false;
let cpfDuplicado = null;
const mensagemCpfDuplicado = "Este CPF já está cadastrado.";
for (const opcao of opcoesHabilidades) opcao.setAttribute("aria-describedby", "erro-habilidades");
const botaoNovo = document.getElementById("novoCandidato");
const busca = document.getElementById("busca");
const filtroStatus = document.getElementById("filtroStatus");
const contador = document.getElementById("contador");
const botaoSalvar = document.getElementById("salvarCandidato");
const painel = document.getElementById("painel");
const statusPainel = document.getElementById("statusPainel");
const atualizacao = document.getElementById("atualizacao");
const nota = document.getElementById("nota");
const editarNota = document.getElementById("editarNota");
const formularioNota = document.getElementById("formularioNota");
const textoNota = document.getElementById("textoNota");
const mensagemNota = document.getElementById("mensagemNota");
const confirmacao = document.getElementById("confirmacao");
const aviso = document.getElementById("aviso");

for (const seletor of [campos.status, statusPainel, filtroStatus]) {
  for (const etapa of etapas) seletor.add(new Option(etapa));
}

let banco;
let modal;
let detalhes;
let toast;
let renderizarCandidatos;
let gravando = false;
let candidatoEmEdicao = null;
let candidatoNoPainel = null;
let botaoOrigem = null;
let estadoInicial = "";
let abrirEdicao = false;

async function carregarDemonstrativos() {
  if (!(await bancoAindaNaoExiste())) return candidatosIniciais;

  try {
    const url = new URL("../assets/curriculo.pdf", import.meta.url);
    const resposta = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!resposta.ok) return candidatosIniciais;

    const tipo = "application/pdf";
    const marina = new File([await resposta.blob()], "Marina-Lopes.pdf", { type: tipo });
    if (await validarCurriculo(marina)) return candidatosIniciais;
    const rafael = new File([marina], "Rafael-Costa.pdf", { type: tipo });
    const arquivos = new Map([[1, marina], [2, rafael]]);

    return candidatosIniciais.map(candidato => {
      const arquivo = arquivos.get(candidato.id);
      return arquivo ? { ...candidato, curriculo: { arquivo } } : candidato;
    });
  } catch {
    return candidatosIniciais;
  }
}

async function carregarInterface() {
  const bootstrap = window.bootstrap;
  if (!bootstrap?.Modal || !bootstrap.Offcanvas || !bootstrap.Toast || !bootstrap.Tooltip) {
    contador.textContent = "Não foi possível carregar a interface. Verifique sua conexão e recarregue a página.";
    return;
  }
  modal = new bootstrap.Modal(modalCandidato);
  detalhes = new bootstrap.Offcanvas(painel);
  toast = new bootstrap.Toast(aviso, { delay: 2700 });

  try {
    const demonstrativos = await carregarDemonstrativos();
    banco = await inicializarBanco(demonstrativos);
    const registros = await carregarCandidatosDoBanco(banco);
    for (const candidato of registros) {
      if (candidato.curriculo) candidato.curriculo.url = URL.createObjectURL(candidato.curriculo.arquivo);
      candidatos.push(candidato);
    }
  } catch (erro) {
    for (const candidato of candidatos) revogarCurriculo(candidato.curriculo);
    candidatos.length = 0;
    banco?.close();
    banco = undefined;
    contador.textContent = mensagemDeArmazenamento(erro, "Não foi possível carregar os candidatos. Recarregue a página.");
    return;
  }

  renderizarCandidatos = iniciarLista(candidatos, {
    visualizar: abrirPainel,
    editar: abrirModal,
    remover: removerCandidato,
  });
  document.querySelector(".table-responsive").hidden = false;
  botaoNovo.disabled = busca.disabled = filtroStatus.disabled = false;
}

function revogarCurriculo(curriculo) {
  if (curriculo?.url) URL.revokeObjectURL(curriculo.url);
}

function mensagemDeArmazenamento(erro, mensagem) {
  if (erro.name === "ConflictError") {
    return "Este cadastro foi alterado em outra aba. Recarregue a página antes de continuar.";
  }
  if (erro.name === "QuotaExceededError") return "Espaço de armazenamento insuficiente.";
  if (["InvalidStateError", "SecurityError", "VersionError"].includes(erro.name)) {
    return "Armazenamento indisponível. Recarregue a página e tente novamente.";
  }
  if (erro.name === "NotFoundError") return "Candidato não encontrado. Recarregue a página.";
  return mensagem;
}

function bloquearGravacao(area, ativa) {
  gravando = ativa;
  area.inert = ativa;
  area.setAttribute("aria-busy", String(ativa));
}

function notificar(mensagem) {
  aviso.textContent = mensagem;
  toast.show();
}

function devolverFoco() {
  const destino = document.getElementById(botaoOrigem.id);
  destino?.focus();
  if (!destino || document.activeElement !== destino) botaoNovo.focus();
  botaoOrigem = null;
}

function confirmar(titulo, mensagem, acao, aoConfirmar) {
  document.getElementById("tituloConfirmacao").textContent = titulo;
  document.getElementById("mensagemConfirmacao").textContent = mensagem;
  confirmacao.querySelector(".btn-danger").textContent = acao;
  const origem = document.querySelector(".modal.show, .offcanvas.show") || document.body;
  origem.append(confirmacao);
  confirmacao.returnValue = "";
  confirmacao.addEventListener("close", () => {
    if (confirmacao.returnValue === "confirmar") aoConfirmar();
  }, { once: true });
  confirmacao.showModal();
}

confirmacao.addEventListener("keydown", evento => {
  if (evento.key === "Escape") evento.stopPropagation();
});

function removerCandidato(candidato) {
  if (gravando || !banco) return;
  const origem = document.activeElement;
  const avisoExclusao = candidato.curriculo ? " e seu currículo serão excluídos." : " será excluído.";
  confirmar("Remover candidato?", `O cadastro de ${candidato.nome}${avisoExclusao}`, "Remover", async () => {
    const indice = candidatos.indexOf(candidato);
    if (gravando || indice === -1) return;
    const peloPainel = candidatoNoPainel === candidato;
    const area = peloPainel ? painel : document.querySelector("main");
    bloquearGravacao(area, true);
    try {
      await excluirCandidato(banco, candidato.id, candidato.revisao);
    } catch (erro) {
      notificar(mensagemDeArmazenamento(erro, "Não foi possível remover o candidato. Tente novamente."));
      return;
    } finally {
      bloquearGravacao(area, false);
      origem.focus();
    }

    candidatos.splice(indice, 1);
    revogarCurriculo(candidato.curriculo);
    renderizarCandidatos();
    if (peloPainel) detalhes.hide();
    else botaoNovo.focus();
    notificar("Candidato removido.");
  });
}

const pdf = document.getElementById("pdf");
const nomeArquivo = document.getElementById("nomeArquivo");
const escolher = document.getElementById("escolher");
const botaoRemoverAnexo = document.getElementById("removerAnexo");
const erroArquivo = document.getElementById("erroArquivo");
const descartarArquivoInvalido = document.getElementById("descartarArquivoInvalido");
let anexo = null;
let revisaoAnexo = 0;
let validandoAnexo = false;

function mostrarErroArquivo(erro = "") {
  erroArquivo.textContent = erro;
  erroArquivo.hidden = !erro;
  descartarArquivoInvalido.hidden = !erro;
  escolher.closest(".anexo").classList.toggle("is-invalid", Boolean(erro));
  if (erro) escolher.setAttribute("aria-invalid", "true");
  else escolher.removeAttribute("aria-invalid");
}

function mostrarAnexo() {
  const removido = !anexo && candidatoEmEdicao?.curriculo;
  const nome = anexo && (anexo.name || candidatoEmEdicao?.curriculo?.nome);
  nomeArquivo.textContent = nome || (removido ? "Remoção ao salvar" : "Sem anexo");
  nomeArquivo.title = nome || "";
  escolher.textContent = anexo ? "Substituir PDF" : "Anexar PDF";
  botaoRemoverAnexo.hidden = !anexo && !removido;
  botaoRemoverAnexo.textContent = removido ? "Desfazer" : "Remover PDF";
  botaoRemoverAnexo.classList.toggle("desfazer", Boolean(removido));
  botaoRemoverAnexo.classList.toggle("perigo", !removido);
}

escolher.addEventListener("click", () => pdf.click());
pdf.addEventListener("change", async () => {
  const arquivo = pdf.files[0];
  pdf.value = "";
  if (!arquivo) return;
  const revisao = ++revisaoAnexo;
  validandoAnexo = true;
  botaoSalvar.disabled = true;
  mostrarErroArquivo();

  const erro = await validarCurriculo(arquivo);
  if (revisao !== revisaoAnexo) return;

  validandoAnexo = false;
  botaoSalvar.disabled = false;
  mostrarErroArquivo(erro);
  if (!erro) {
    anexo = arquivo;
    mostrarAnexo();
  }
});

descartarArquivoInvalido.addEventListener("click", () => {
  mostrarErroArquivo();
  escolher.focus();
});

botaoRemoverAnexo.addEventListener("click", () => {
  revisaoAnexo++;
  validandoAnexo = false;
  botaoSalvar.disabled = false;
  mostrarErroArquivo();
  anexo = anexo ? null : candidatoEmEdicao.curriculo.arquivo;
  mostrarAnexo();
  if (botaoRemoverAnexo.hidden) escolher.focus();
});

function abrirModal(botao, candidato = null) {
  if (gravando || !banco) return;
  toast.hide();
  candidatoEmEdicao = candidato;
  botaoOrigem = botao;
  const { min, max } = limitesNascimento();
  campos.nascimento.min = min;
  campos.nascimento.max = max;
  document.getElementById("tituloModal").textContent = candidato ? "Editar candidato" : "Novo candidato";
  if (candidato) {
    for (const campo of ["cpf", "nome", "celular", "email", "sexo", "nascimento", "status", "observacoes"]) {
      if (preencherMascaras[campo]) preencherMascaras[campo](candidato[campo]);
      else campos[campo].value = candidato[campo];
    }
    for (const opcao of opcoesHabilidades) {
      opcao.checked = candidato.habilidades.includes(opcao.value);
    }
  }
  anexo = candidato?.curriculo?.arquivo || null;
  mostrarAnexo();
  estadoInicial = estadoFormulario();
  modal.show(botao);
}

function estadoFormulario() {
  return new URLSearchParams(new FormData(formulario)).toString();
}

function aplicarMascara(campo, formatar) {
  let anterior = null;
  let ultimoValor = campo.value;

  campo.addEventListener("beforeinput", () => {
    anterior = {
      valor: campo.value, inicio: campo.selectionStart, fim: campo.selectionEnd, direcao: campo.selectionDirection,
    };
  });

  campo.addEventListener("input", evento => {
    const edicao = anterior;
    anterior = null;
    let digitos = somenteDigitos(campo.value);
    let posicao = somenteDigitos(campo.value.slice(0, campo.selectionStart)).length;

    const insercao = evento.inputType?.startsWith("insert");
    if (edicao && insercao) {
      const texto = evento.data ?? campo.value.slice(edicao.inicio, campo.selectionStart);
      if (texto && !somenteDigitos(texto)) {
        campo.value = edicao.valor;
        campo.setSelectionRange(edicao.inicio, edicao.fim, edicao.direcao);
        return;
      }
    }

    if (edicao && insercao && digitos.length > limiteDigitos) {
      const antes = somenteDigitos(edicao.valor.slice(0, edicao.inicio));
      const depois = somenteDigitos(edicao.valor.slice(edicao.fim));
      const espaco = limiteDigitos - antes.length - depois.length;
      const inseridos = digitos.slice(antes.length, posicao).slice(0, espaco);
      digitos = antes + inseridos + depois;
      posicao = antes.length + inseridos.length;
    } else if (!edicao && digitos.length > limiteDigitos) {
      const conhecidos = somenteDigitos(ultimoValor);
      if (conhecidos.length === limiteDigitos) {
        posicao -= digitos.length - conhecidos.length;
        digitos = conhecidos;
      }
    }

    const voltar = evento.inputType === "deleteContentBackward";
    const avancar = evento.inputType === "deleteContentForward";
    if (edicao && (voltar || avancar) && edicao.inicio === edicao.fim
        && digitos === somenteDigitos(edicao.valor) && campo.value !== edicao.valor) {
      // A exclusão nativa atingiu apenas um separador.
      const indice = posicao - Number(voltar);
      if (indice >= 0 && indice < digitos.length) {
        digitos = digitos.slice(0, indice) + digitos.slice(indice + 1);
        posicao = indice;
      }
    }

    const formatado = formatar(digitos.slice(0, limiteDigitos));
    ultimoValor = formatado;
    if (campo.value === formatado) return;
    campo.value = formatado;
    const digitoAnterior = [...formatado.matchAll(/\d/g)][Math.min(posicao, limiteDigitos) - 1];
    const cursor = digitoAnterior ? digitoAnterior.index + 1 : 0;
    campo.setSelectionRange(cursor, cursor);
  });

  return valor => {
    anterior = null;
    ultimoValor = formatar(valor);
    campo.value = ultimoValor;
  };
}

async function salvarCandidato(evento) {
  evento.preventDefault();
  if (!banco || gravando || botaoSalvar.disabled || validandoAnexo) return;
  tentouSalvar = true;
  const { dados, erros } = validarFormulario();
  const primeiroCampo = Object.keys(controlesValidacao).find(campo => erros[campo]);
  if (primeiroCampo || !erroArquivo.hidden) {
    const controle = primeiroCampo ? controlesValidacao[primeiroCampo][0] : escolher;
    controle.focus({ preventScroll: true });
    controle.scrollIntoView({ block: "nearest" });
    return;
  }

  const original = candidatoEmEdicao;
  const anterior = original?.curriculo;
  const mesmoArquivo = anexo === (anterior?.arquivo || null);
  const curriculo = anexo ? {
    arquivo: anexo,
    nome: mesmoArquivo ? anterior.nome : anexo.name,
    tipo: mesmoArquivo ? anterior.tipo : anexo.type,
  } : null;
  const candidato = { ...original, ...dados, curriculo, atualizado: new Date().toLocaleDateString("pt-BR") };

  botaoSalvar.disabled = true;
  bloquearGravacao(formulario, true);
  let falha;
  try {
    if (original) candidato.revisao = await atualizarCandidato(banco, candidato);
    else {
      candidato.id = await cadastrarCandidato(banco, candidato);
      candidato.revisao = 0;
    }
  } catch (erro) {
    falha = erro;
  } finally {
    bloquearGravacao(formulario, false);
    botaoSalvar.disabled = false;
  }
  if (falha) {
    if (falha.name === "ConstraintError") {
      cpfDuplicado = candidato.cpf;
      mostrarErros({ cpf: mensagemCpfDuplicado });
      campos.cpf.focus();
    } else {
      notificar(mensagemDeArmazenamento(falha, "Não foi possível salvar o candidato. Tente novamente."));
      botaoSalvar.focus();
    }
    return;
  }

  cpfDuplicado = null;
  if (curriculo) curriculo.url = mesmoArquivo ? anterior.url : URL.createObjectURL(curriculo.arquivo);
  if (!mesmoArquivo) revogarCurriculo(anterior);
  if (original) Object.assign(original, candidato);
  else candidatos.push(candidato);
  renderizarCandidatos();
  notificar(original ? "Alterações salvas." : "Candidato cadastrado com sucesso.");
  fecharFormulario();
}

function mostrarErros(erros) {
  for (const [campo, controles] of Object.entries(controlesValidacao)) {
    const mensagem = erros[campo] || "";
    const feedback = document.getElementById(`erro-${campo}`);
    feedback.textContent = mensagem;
    feedback.hidden = !mensagem;
    for (const controle of controles) {
      controle.classList.toggle("is-invalid", Boolean(mensagem));
      if (mensagem) controle.setAttribute("aria-invalid", "true");
      else controle.removeAttribute("aria-invalid");
    }
  }
}

function validarFormulario() {
  const formularioDados = new FormData(formulario);
  const entrada = Object.fromEntries(formularioDados);
  entrada.habilidades = formularioDados.getAll("habilidades");
  const resultado = validarCandidato(entrada, {
    opcoes,
    referencia: dataCivilAtual(),
  });
  if (campos.nascimento.validity.badInput) resultado.erros.nascimento = "Data de nascimento inválida.";
  if (campos.email.validity.typeMismatch) resultado.erros.email = "Informe um e-mail válido.";
  if (resultado.dados.cpf !== cpfDuplicado) cpfDuplicado = null;
  mostrarErros(cpfDuplicado ? { ...resultado.erros, cpf: mensagemCpfDuplicado } : resultado.erros);
  return resultado;
}

function fecharFormulario() {
  estadoInicial = null;
  modal.hide();
}

botaoNovo.addEventListener("click", () => abrirModal(botaoNovo));
formulario.addEventListener("submit", salvarCandidato);
formulario.addEventListener("input", () => {
  if (tentouSalvar) validarFormulario();
});

modalCandidato.addEventListener("shown.bs.modal", () => {
  botaoSalvar.disabled = validandoAnexo;
  campos.cpf.focus();
  formulario.querySelector(".modal-body").scrollTop = 0;
});

modalCandidato.addEventListener("hide.bs.modal", evento => {
  if (gravando) {
    evento.preventDefault();
    return;
  }
  const alterado = estadoFormulario() !== estadoInicial;
  const arquivoOriginal = candidatoEmEdicao?.curriculo?.arquivo || null;
  if (estadoInicial !== null && (alterado || anexo !== arquivoOriginal || validandoAnexo)) {
    evento.preventDefault();
    confirmar("Descartar alterações?", "Os dados alterados serão perdidos.", "Descartar", fecharFormulario);
    return;
  }
  revisaoAnexo++;
  validandoAnexo = false;
  botaoSalvar.disabled = true;
});

modalCandidato.addEventListener("hidden.bs.modal", () => {
  formulario.reset();
  for (const preencher of Object.values(preencherMascaras)) preencher("");
  tentouSalvar = false;
  cpfDuplicado = null;
  mostrarErros({});
  mostrarErroArquivo();
  candidatoEmEdicao = null;
  anexo = null;
  mostrarAnexo();
  devolverFoco();
});

function abrirPainel(botao, candidato) {
  if (gravando || !banco) return;
  toast.hide();
  botaoOrigem = botao;
  candidatoNoPainel = candidato;
  document.getElementById("nomePainel").textContent = candidato.nome;
  document.getElementById("emailPainel").textContent = candidato.email;
  document.getElementById("celularPainel").textContent = formatarCelular(candidato.celular);
  document.getElementById("cpfPainel").textContent = ocultarCpf(candidato.cpf);
  document.getElementById("nascimentoPainel").textContent = nascimentoComIdade(candidato.nascimento);
  document.getElementById("sexoPainel").textContent = candidato.sexo;
  atualizacao.textContent = `Atualizado em ${candidato.atualizado}`;
  statusPainel.value = candidato.status;
  mostrarHabilidades(painel.querySelector(".etiquetas"), candidato.habilidades);
  mostrarCurriculo(document.getElementById("curriculoPainel"), candidato.curriculo, true);
  mostrarNota();
  mensagemNota.textContent = "";
  painel.querySelector(".offcanvas-body").scrollTop = 0;
  document.getElementById("nomePainel").scrollTop = 0;
  detalhes.show(botao);
}

async function gravarNoPainel(alteracoes) {
  const original = candidatoNoPainel;
  const dados = { ...alteracoes, atualizado: new Date().toLocaleDateString("pt-BR") };
  bloquearGravacao(painel, true);
  try {
    dados.revisao = await atualizarCandidato(banco, { ...original, ...dados });
  } catch (erro) {
    notificar(mensagemDeArmazenamento(erro, "Não foi possível gravar a alteração. Tente novamente."));
    return false;
  } finally {
    bloquearGravacao(painel, false);
  }
  Object.assign(original, dados);
  atualizacao.textContent = `Atualizado em ${original.atualizado}`;
  renderizarCandidatos();
  return true;
}

statusPainel.addEventListener("change", async () => {
  if (gravando || !candidatoNoPainel) return;
  const status = statusPainel.value;
  statusPainel.value = candidatoNoPainel.status;
  if (await gravarNoPainel({ status })) statusPainel.value = status;
  statusPainel.focus();
});

function mostrarNota() {
  formularioNota.hidden = true;
  nota.hidden = false;
  editarNota.hidden = false;
  nota.textContent = candidatoNoPainel.observacoes || "Nenhuma observação.";
  editarNota.querySelector("span").textContent = candidatoNoPainel.observacoes ? "Editar" : "Adicionar";
}

editarNota.addEventListener("click", () => {
  mensagemNota.textContent = "";
  editarNota.hidden = true;
  nota.hidden = true;
  formularioNota.hidden = false;
  textoNota.value = candidatoNoPainel.observacoes;
  textoNota.focus();
  textoNota.setSelectionRange(textoNota.value.length, textoNota.value.length);
});

document.getElementById("cancelarNota").addEventListener("click", () => {
  mostrarNota();
  editarNota.focus();
});

formularioNota.addEventListener("submit", async evento => {
  evento.preventDefault();
  if (gravando || !candidatoNoPainel) return;
  if (!(await gravarNoPainel({ observacoes: textoNota.value.trim() }))) {
    textoNota.focus();
    return;
  }
  mostrarNota();
  editarNota.focus();
  mensagemNota.textContent = candidatoNoPainel.observacoes ? "Observação salva." : "Observação removida.";
});

function notaAlterada() {
  return !formularioNota.hidden && textoNota.value !== candidatoNoPainel.observacoes;
}

function verificarNota(continuar) {
  if (notaAlterada()) {
    confirmar("Descartar observação?", "Há alterações que ainda não foram salvas.", "Descartar", () => {
      mostrarNota();
      continuar();
    });
  } else {
    continuar();
  }
}

document.getElementById("removerPainel").addEventListener("click", () => {
  verificarNota(() => removerCandidato(candidatoNoPainel));
});

document.getElementById("editarPainel").addEventListener("click", () => {
  verificarNota(() => {
    abrirEdicao = true;
    detalhes.hide();
  });
});

painel.addEventListener("keydown", evento => {
  if (evento.key === "Escape" && notaAlterada()) evento.preventDefault();
});

painel.addEventListener("hide.bs.offcanvas", evento => {
  if (gravando) {
    evento.preventDefault();
    return;
  }
  if (notaAlterada()) {
    evento.preventDefault();
    verificarNota(() => detalhes.hide());
  }
});

painel.addEventListener("hidden.bs.offcanvas", () => {
  if (abrirEdicao) abrirModal(botaoOrigem, candidatoNoPainel);
  else devolverFoco();
  abrirEdicao = false;
  candidatoNoPainel = null;
});

carregarInterface();
