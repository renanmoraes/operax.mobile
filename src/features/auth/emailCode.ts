/**
 * Código de entrada que chega por e-mail: o botão "Copiar código" abre `https://app.operax.digital/codigo/entrar#123456`.
 * Com o app instalado, o celular entrega esse link ao app.
 */

/** Lê o código do link do e-mail. Só aceita 6 números: qualquer pessoa pode montar um link. */
export function codeFromEmailLink(url: string): string | null {
  const m = /^(?:https:\/\/app\.operax\.digital|operax:\/)?\/codigo\/entrar\/?(?:\?[^#]*)?#(\d{6})$/.exec(url.trim());
  return m ? m[1] : null;
}

/** É o link do código, com ou sem número válido? */
export function isEmailCodeLink(url: string): boolean {
  return /^(?:https:\/\/app\.operax\.digital|operax:\/)?\/codigo(?:\/entrar)?\/?(?:[?#].*)?$/.test(url.trim());
}

/** Acha o código no texto copiado: só o número ("123456", "123 456") ou a frase do assunto do e-mail. */
export function codeFromText(text: string): string | null {
  const compact = text.trim().replace(/^(\d{3})[\s-](\d{3})$/, '$1$2');
  const found = compact.match(/(?<!\d)\d{6}(?!\d)/g);
  // Dois números de 6 dígitos no mesmo texto: não dá para saber qual é, então não chuta.
  return found && new Set(found).size === 1 ? found[0] : null;
}

type Listener = (code: string) => void;
const waiting: Listener[] = [];
let last: string | null = null;

/** A tela que está pedindo um código se inscreve aqui. Com mais de uma, recebe a última aberta. */
export function waitForEmailCode(listener: Listener): () => void {
  waiting.push(listener);
  return () => {
    const i = waiting.lastIndexOf(listener);
    if (i >= 0) waiting.splice(i, 1);
  };
}

/** Entrega o código à tela que espera. `false`: nenhuma espera, e o código fica guardado para a tela "Seu código". */
export function deliverEmailCode(code: string): boolean {
  const target = waiting[waiting.length - 1];
  if (target) {
    target(code);
    return true;
  }
  last = code;
  return false;
}

/** Código que chegou sem nenhuma tela esperando. */
export function pendingEmailCode(): string | null {
  return last;
}

export function clearPendingEmailCode(): void {
  last = null;
}
