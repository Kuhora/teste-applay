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

export function nascimentoComIdade(data) {
  const hoje = new Date();
  const [ano, mes, dia] = data.split("-").map(Number);
  let idade = hoje.getFullYear() - ano;
  const mesAtual = hoje.getMonth() + 1;
  if (mesAtual < mes || (mesAtual === mes && hoje.getDate() < dia)) idade--;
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
