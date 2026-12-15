const candidatos = [
  {
    id: 1,
    cpf: "42604610876",
    nome: "Lucas Vieira Dias",
    celular: "11957770782",
    email: "lvdias98@gmail.com",
    sexo: "Masculino",
    nascimento: "1998-12-01",
    habilidades: ["html", "css", "js"],
  },
  {
    id: 2,
    cpf: "42604610876",
    nome: "Nelson Santana",
    celular: "11957770782",
    email: "lvdias98@gmail.com",
    sexo: "Masculino",
    nascimento: "1998-12-01",
    habilidades: ["html", "css", "js"],
  },
];

const modalCandidato = document.getElementById("modalCandidato");
const modal = new window.bootstrap.Modal(modalCandidato);
const formulario = document.getElementById("formularioCandidato");
const { cpf, nome, celular, email, sexo, nascimento } = formulario.elements;
const opcoesHabilidades = formulario.querySelectorAll('[name="habilidades"]');
const busca = document.getElementById("busca");
const lista = document.getElementById("listaCandidatos");
const botaoNovo = document.getElementById("novoCandidato");
const botaoSalvar = document.getElementById("salvarCandidato");

let proximoId = candidatos.length + 1;
let candidatoEmEdicao = null;
let botaoOrigem = null;

function abrirModal(botao, candidato = null) {
  candidatoEmEdicao = candidato;
  botaoOrigem = botao;

  if (candidato) {
    cpf.value = candidato.cpf;
    nome.value = candidato.nome;
    celular.value = candidato.celular;
    email.value = candidato.email;
    sexo.value = candidato.sexo;
    nascimento.value = candidato.nascimento;

    for (const opcao of opcoesHabilidades) {
      opcao.checked = candidato.habilidades.includes(opcao.value);
    }
  }

  modal.show(botao);
}

function salvarCandidato(evento) {
  evento.preventDefault();
  if (botaoSalvar.disabled) return;

  const dados = {
    cpf: cpf.value,
    nome: nome.value,
    celular: celular.value,
    email: email.value,
    sexo: sexo.value,
    nascimento: nascimento.value,
    habilidades: new FormData(formulario).getAll("habilidades"),
  };

  if (candidatoEmEdicao) {
    Object.assign(candidatoEmEdicao, dados);
  } else {
    candidatos.push({ id: proximoId++, ...dados });
  }

  listarCandidatos();
  modal.hide();
}

function listarCandidatos() {
  const termo = busca.value.toLowerCase();
  const linhas = document.createDocumentFragment();

  for (const candidato of candidatos) {
    const valores = [
      candidato.cpf,
      candidato.nome,
      candidato.celular,
      candidato.email,
      candidato.sexo,
      candidato.nascimento.split("-").reverse().join("/"),
      candidato.habilidades.join(", ").toUpperCase(),
    ];

    if (!valores.join(" ").toLowerCase().includes(termo)) continue;

    const linha = document.createElement("tr");
    for (const valor of valores) {
      linha.insertCell().textContent = valor;
    }

    const editar = document.createElement("button");
    editar.type = "button";
    editar.textContent = "Editar";
    editar.addEventListener("click", () => abrirModal(editar, candidato));
    linha.insertCell().append(editar);

    const remover = document.createElement("button");
    remover.type = "button";
    remover.textContent = "Remover";
    remover.addEventListener("click", () => window.alert("Erro ao remover!"));
    linha.insertCell().append(remover);

    linhas.append(linha);
  }

  lista.replaceChildren(linhas);
}

botaoNovo.addEventListener("click", () => abrirModal(botaoNovo));
busca.addEventListener("input", listarCandidatos);
formulario.addEventListener("submit", salvarCandidato);

modalCandidato.addEventListener("shown.bs.modal", () => {
  botaoSalvar.disabled = false;
  cpf.focus();
});

modalCandidato.addEventListener("hide.bs.modal", () => {
  botaoSalvar.disabled = true;
});

modalCandidato.addEventListener("hidden.bs.modal", () => {
  formulario.reset();
  candidatoEmEdicao = null;
  (botaoOrigem?.isConnected ? botaoOrigem : botaoNovo).focus();
  botaoOrigem = null;
});

listarCandidatos();
