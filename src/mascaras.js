import { limiteDigitos, somenteDigitos } from "./formatacao.js";

export function aplicarMascara(campo, formatar) {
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
