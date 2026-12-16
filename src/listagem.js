import { formatarCelular, mostrarCurriculo, mostrarHabilidades, normalizar, ocultarCpf, somenteDigitos } from "./formatacao.js";

export const etapas = ["Cadastrado", "Em análise", "Entrevista", "Aprovado", "Reprovado"];

const busca = document.getElementById("busca");
const filtro = document.getElementById("filtroStatus");
const tabela = document.querySelector("table");
const conteinerTabela = tabela.parentElement;
const lista = document.getElementById("listaCandidatos");
const modelo = document.getElementById("modeloCandidato");
const vazio = document.getElementById("vazio");
const limpar = document.getElementById("limpar");
const primeiro = document.getElementById("primeiroCandidato");
const contador = document.getElementById("contador");
const paginacao = document.getElementById("paginacao");
const ordenadores = tabela.querySelectorAll("[data-ordem]");
const porPagina = 10;
let pagina = 1;
let ordem = "";
let direcao = 1;

const observarTabela = new ResizeObserver(() => {
  const temRolagem = conteinerTabela.scrollWidth > conteinerTabela.clientWidth;
  if (temRolagem) conteinerTabela.tabIndex = 0;
  else conteinerTabela.removeAttribute("tabindex");
});
observarTabela.observe(conteinerTabela);
observarTabela.observe(tabela);

function filtrar(candidatos) {
  const termo = normalizar(busca.value);
  const cpfOculto = /^\*{3}\.\d{3}\.\*{3}-\*{2}$/.test(termo);
  const cpf = /^[\d.\s-]+$/.test(termo) ? somenteDigitos(termo) : "";
  const resultado = candidatos.filter(candidato => {
    if (filtro.value && filtro.value !== candidato.status) return false;
    return normalizar(candidato.nome).includes(termo)
      || normalizar(candidato.email).includes(termo)
      || (cpfOculto && ocultarCpf(candidato.cpf) === termo)
      || (cpf && candidato.cpf.includes(cpf));
  });

  if (ordem === "nome") {
    resultado.sort((a, b) => direcao * a.nome.localeCompare(b.nome, "pt-BR"));
  } else if (ordem === "status") {
    resultado.sort((a, b) => direcao * (etapas.indexOf(a.status) - etapas.indexOf(b.status)));
  }
  return resultado;
}

function criarLinha(candidato, acoes) {
  const linha = modelo.content.firstElementChild.cloneNode(true);
  const [identificacao, contato, habilidades, status, curriculo] = linha.cells;
  const nome = identificacao.querySelector("button");
  nome.id = `nome-${candidato.id}`;
  nome.textContent = candidato.nome;
  nome.addEventListener("click", () => acoes.visualizar(nome, candidato));
  identificacao.querySelector("small").textContent = ocultarCpf(candidato.cpf);
  contato.querySelector("span").textContent = candidato.email;
  contato.querySelector("small").textContent = formatarCelular(candidato.celular);
  mostrarHabilidades(habilidades.firstElementChild, candidato.habilidades);
  status.firstElementChild.textContent = candidato.status;
  status.firstElementChild.dataset.status = candidato.status;
  mostrarCurriculo(curriculo, candidato.curriculo);

  const [ver, editar, remover] = linha.querySelectorAll(".acoes button");
  ver.id = `ver-${candidato.id}`;
  editar.id = `editar-${candidato.id}`;
  for (const botao of [ver, editar, remover]) {
    const acao = botao === ver ? "Visualizar detalhes de" : botao.title;
    botao.setAttribute("aria-label", `${acao} ${candidato.nome}`);
    const dica = new window.bootstrap.Tooltip(botao, { animation: false });
    botao.addEventListener("click", () => dica.hide());
  }
  ver.addEventListener("click", () => acoes.visualizar(ver, candidato));
  editar.addEventListener("click", () => acoes.editar(editar, candidato));
  remover.addEventListener("click", () => acoes.remover(candidato));
  return linha;
}

function paginar(total) {
  paginacao.replaceChildren();
  paginacao.hidden = total < 2;
  if (paginacao.hidden) return;

  function adicionar(rotulo, destino, atual = false) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = rotulo;
    botao.className = atual ? "btn btn-primary" : "btn";
    if (atual) botao.setAttribute("aria-current", "page");
    botao.disabled = destino < 1 || destino > total;
    botao.dataset.pagina = destino;
    paginacao.append(botao);
  }

  adicionar("Anterior", pagina - 1);
  const numeros = total <= 7
    ? Array.from({ length: total }, (_, indice) => indice + 1)
    : [...new Set([1, pagina - 1, pagina, pagina + 1, total].filter(numero => numero >= 1 && numero <= total))];
  let anterior = 0;
  for (const numero of numeros) {
    if (numero - anterior === 2) {
      adicionar(anterior + 1, anterior + 1);
    } else if (numero - anterior > 2) {
      const reticencias = document.createElement("span");
      reticencias.className = "align-self-center";
      reticencias.textContent = "…";
      reticencias.setAttribute("aria-hidden", "true");
      paginacao.append(reticencias);
    }
    adicionar(numero, numero, numero === pagina);
    anterior = numero;
  }
  adicionar("Próxima", pagina + 1);
}

export function iniciarLista(candidatos, acoes) {
  function listarCandidatos() {
    const resultado = filtrar(candidatos);
    const total = resultado.length;
    const paginas = Math.ceil(total / porPagina);
    pagina = Math.min(pagina, paginas || 1);
    const inicio = (pagina - 1) * porPagina;
    const fim = Math.min(inicio + porPagina, total);
    for (const botao of lista.querySelectorAll(".acoes button")) {
      window.bootstrap.Tooltip.getInstance(botao).dispose();
    }
    lista.replaceChildren(...resultado.slice(inicio, fim).map(item => criarLinha(item, acoes)));

    tabela.hidden = total === 0;
    vazio.hidden = total > 0;
    if (!total) {
      const filtrado = candidatos.length > 0;
      vazio.querySelector("h2").textContent = filtrado ? "Nenhum candidato encontrado" : "Nenhum candidato cadastrado";
      vazio.querySelector("p").textContent = filtrado
        ? "Tente outro nome, CPF ou e-mail."
        : "Cadastre o primeiro candidato para começar.";
      limpar.hidden = !filtrado;
      primeiro.hidden = filtrado;
    }

    const quantidade = candidatos.length;
    contador.textContent = quantidade === 1 ? "1 candidato" : `${quantidade} candidatos`;
    if (paginas > 1) contador.textContent = `Exibindo ${inicio + 1}–${fim} de ${total} candidatos`;
    else if (total !== quantidade) contador.textContent = `Exibindo ${total} de ${contador.textContent}`;
    paginar(paginas);
  }

  function voltarAoInicio() {
    pagina = 1;
    listarCandidatos();
  }

  busca.addEventListener("input", voltarAoInicio);
  filtro.addEventListener("change", voltarAoInicio);
  limpar.addEventListener("click", () => {
    busca.value = "";
    filtro.value = "";
    voltarAoInicio();
    busca.focus();
  });
  primeiro.addEventListener("click", () => acoes.editar(primeiro));
  paginacao.addEventListener("click", evento => {
    const botao = evento.target.closest("button");
    if (!botao) return;
    pagina = Number(botao.dataset.pagina);
    listarCandidatos();
    paginacao.querySelector("[aria-current]").focus();
  });

  for (const botao of ordenadores) {
    botao.addEventListener("click", () => {
      direcao = ordem === botao.dataset.ordem ? -direcao : 1;
      ordem = botao.dataset.ordem;
      for (const outro of ordenadores) {
        outro.parentElement.removeAttribute("aria-sort");
        outro.querySelector("i").className = "bi bi-arrow-down-up";
      }
      const crescente = direcao === 1;
      botao.parentElement.setAttribute("aria-sort", crescente ? "ascending" : "descending");
      botao.querySelector("i").className = crescente ? "bi bi-arrow-up" : "bi bi-arrow-down";
      voltarAoInicio();
    });
  }

  listarCandidatos();
  return listarCandidatos;
}
