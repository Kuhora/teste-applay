export function normalizar(texto) {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export const limiteDigitos = 11;

export function somenteDigitos(valor) {
  return valor.replace(/\D/g, "");
}

export function ocultarCpf(cpf) {
  const trecho = cpf.length === limiteDigitos ? cpf.slice(3, 6) : "***";
  return `***.${trecho}.***-**`;
}

export function formatarCpf(cpf) {
  return cpf.replace(/^(\d{3})(?=\d)/, "$1.")
    .replace(/^(\d{3}\.\d{3})(?=\d)/, "$1.")
    .replace(/^(\d{3}\.\d{3}\.\d{3})(?=\d)/, "$1-");
}

export function formatarCelular(celular) {
  if (!celular) return "";
  return `(${celular}`.replace(/^(\(\d{2})(?=\d)/, "$1) ")
    .replace(/(\d{5})(?=\d)/, "$1-");
}

export function dataCivilAtual() {
  const hoje = new Date();
  const ano = String(hoje.getFullYear()).padStart(4, "0");
  const mes = String(hoje.getMonth() + 1).padStart(2, "0");
  const dia = String(hoje.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

export function calcularIdade(data, referencia) {
  const anos = Number(referencia.slice(0, 4)) - Number(data.slice(0, 4));
  return anos - Number(referencia.slice(5) < data.slice(5));
}

export function nascimentoComIdade(data) {
  const idade = calcularIdade(data, dataCivilAtual());
  const nascimento = data.split("-").reverse().join("/");
  if (idade < 0) return nascimento;
  return `${nascimento} (${idade} ${idade === 1 ? "ano" : "anos"})`;
}

export function mostrarHabilidades(elemento, habilidades) {
  elemento.replaceChildren();
  for (const habilidade of habilidades) {
    const etiqueta = document.createElement("span");
    etiqueta.textContent = habilidade;
    elemento.append(etiqueta);
  }
}

export function mostrarCurriculo(elemento, curriculo, detalhes = false) {
  if (!curriculo) {
    elemento.textContent = detalhes ? "Sem currículo" : "—";
    return;
  }

  const link = document.createElement("a");
  link.className = "link pdf";
  link.href = curriculo.url;
  link.target = "_blank";
  link.rel = "noopener";
  link.setAttribute("aria-label", `Ver PDF em nova aba, ${curriculo.arquivo.name}`);
  const icone = document.createElement("i");
  icone.className = "bi bi-file-earmark-text";
  icone.setAttribute("aria-hidden", "true");
  link.append(icone, "Ver PDF");
  elemento.replaceChildren();
  if (detalhes) elemento.append(curriculo.arquivo.name);
  elemento.append(link);
}
