import { etapas, iniciarLista } from "./listagem.js";
import {
  dataCivilAtual, formatarCelular, formatarCpf, limiteDigitos, mostrarCurriculo, mostrarHabilidades,
  nascimentoComIdade, ocultarCpf, somenteDigitos,
} from "./formatacao.js";
import { validarCandidato, validarCurriculo } from "./validacoes.js";

const candidatos = [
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

const modalCandidato = document.getElementById("modalCandidato");
const modal = new window.bootstrap.Modal(modalCandidato);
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
for (const opcao of opcoesHabilidades) opcao.setAttribute("aria-describedby", "erro-habilidades");
const botaoNovo = document.getElementById("novoCandidato");
const botaoSalvar = document.getElementById("salvarCandidato");
const painel = document.getElementById("painel");
const detalhes = new window.bootstrap.Offcanvas(painel);
const statusPainel = document.getElementById("statusPainel");
const atualizacao = document.getElementById("atualizacao");
const nota = document.getElementById("nota");
const editarNota = document.getElementById("editarNota");
const formularioNota = document.getElementById("formularioNota");
const textoNota = document.getElementById("textoNota");
const mensagemNota = document.getElementById("mensagemNota");
const confirmacao = document.getElementById("confirmacao");
const aviso = document.getElementById("aviso");
const toast = new window.bootstrap.Toast(aviso, { delay: 2700 });

for (const seletor of [campos.status, statusPainel, document.getElementById("filtroStatus")]) {
  for (const etapa of etapas) seletor.add(new Option(etapa));
}

let proximoId = candidatos.length + 1;
let candidatoEmEdicao = null;
let candidatoNoPainel = null;
let botaoOrigem = null;
let estadoInicial = "";
let abrirEdicao = false;

const listarCandidatos = iniciarLista(candidatos, {
  visualizar: abrirPainel,
  editar: abrirModal,
  remover: removerCandidato,
});

function notificar(mensagem) {
  aviso.textContent = mensagem;
  toast.show();
}

function devolverFoco() {
  const destino = document.getElementById(botaoOrigem.id);
  (destino && !destino.hidden ? destino : botaoNovo).focus();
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
  const avisoExclusao = candidato.curriculo ? " e seu currículo serão excluídos." : " será excluído.";
  confirmar("Remover candidato?", `O cadastro de ${candidato.nome}${avisoExclusao}`, "Remover", () => {
    const indice = candidatos.indexOf(candidato);
    if (indice === -1) return;
    if (candidato.curriculo) URL.revokeObjectURL(candidato.curriculo.url);
    candidatos.splice(indice, 1);
    if (candidatoNoPainel) detalhes.hide();
    else botaoNovo.focus();
    listarCandidatos();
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
  nomeArquivo.textContent = anexo?.name || (removido ? "Remoção ao salvar" : "Sem anexo");
  nomeArquivo.title = anexo?.name || "";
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
  toast.hide();
  candidatoEmEdicao = candidato;
  botaoOrigem = botao;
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
    anterior = { valor: campo.value, inicio: campo.selectionStart, fim: campo.selectionEnd };
  });

  campo.addEventListener("input", evento => {
    const edicao = anterior;
    anterior = null;
    let digitos = somenteDigitos(campo.value);
    let posicao = somenteDigitos(campo.value.slice(0, campo.selectionStart)).length;

    if (edicao && evento.inputType?.startsWith("insert") && digitos.length > limiteDigitos) {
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

function salvarCandidato(evento) {
  evento.preventDefault();
  if (botaoSalvar.disabled || validandoAnexo) return;
  tentouSalvar = true;
  const { dados, erros } = validarFormulario();
  const primeiroCampo = Object.keys(controlesValidacao).find(campo => erros[campo]);
  if (primeiroCampo || !erroArquivo.hidden) {
    const controle = primeiroCampo ? controlesValidacao[primeiroCampo][0] : escolher;
    controle.focus({ preventScroll: true });
    controle.scrollIntoView({ block: "nearest" });
    return;
  }

  botaoSalvar.disabled = true;
  const candidato = candidatoEmEdicao || { id: proximoId++ };
  if (anexo !== (candidato.curriculo?.arquivo || null)) {
    const anterior = candidato.curriculo;
    candidato.curriculo = anexo ? { arquivo: anexo, url: URL.createObjectURL(anexo) } : null;
    if (anterior) URL.revokeObjectURL(anterior.url);
  }
  Object.assign(candidato, dados);
  candidato.atualizado = new Date().toLocaleDateString("pt-BR");
  if (!candidatoEmEdicao) candidatos.push(candidato);
  listarCandidatos();
  notificar(candidatoEmEdicao ? "Alterações salvas." : "Candidato cadastrado com sucesso.");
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
    candidatos,
    idEdicao: candidatoEmEdicao?.id,
    opcoes,
    referencia: dataCivilAtual(),
  });
  if (campos.nascimento.validity.badInput) resultado.erros.nascimento = "Data de nascimento inválida.";
  if (campos.email.validity.typeMismatch) resultado.erros.email = "Informe um e-mail válido.";
  mostrarErros(resultado.erros);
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
  mostrarErros({});
  mostrarErroArquivo();
  candidatoEmEdicao = null;
  anexo = null;
  mostrarAnexo();
  devolverFoco();
});

function abrirPainel(botao, candidato) {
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

function atualizarPainel() {
  candidatoNoPainel.atualizado = new Date().toLocaleDateString("pt-BR");
  atualizacao.textContent = `Atualizado em ${candidatoNoPainel.atualizado}`;
}

statusPainel.addEventListener("change", () => {
  candidatoNoPainel.status = statusPainel.value;
  atualizarPainel();
  listarCandidatos();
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

formularioNota.addEventListener("submit", evento => {
  evento.preventDefault();
  candidatoNoPainel.observacoes = textoNota.value.trim();
  atualizarPainel();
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
