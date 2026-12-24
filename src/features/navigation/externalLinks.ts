/** Telas que só abrem por dentro do app, nunca por link de fora (operax://… ou https://app.operax.digital/…). */
const INTERNAL_ONLY = ['/visualizar'];

/** `path` como o sistema entrega: com ou sem esquema, domínio, barras repetidas ou letras codificadas. */
export function isInternalOnlyPath(path: string): boolean {
  let p = path.trim();
  try {
    p = decodeURIComponent(p);
  } catch {
    /* fica como veio */
  }
  const web = /^https?:\/\/+[^/?#]*/i.exec(p);
  if (web) p = p.slice(web[0].length);
  // operax://visualizar, operax:visualizar, operax:////visualizar: no esquema do app, o "domínio" já é a tela.
  else p = p.replace(/^[a-z][a-z0-9+.-]*:/i, '');
  const route = `/${p.split(/[?#]/)[0]}`.replace(/[\\/]+/g, '/').replace(/\/+$/, '').toLowerCase();
  return INTERNAL_ONLY.some((r) => route === r || route.startsWith(`${r}/`));
}

/**
 * Endereço que o visualizador aceita. Ele só chega aqui pelo próprio app, então vale o arquivo local e o embutido
 * (que no Android de loja vem sem esquema); fica de fora o que abre página solta: http, javascript:, data: e "..".
 */
export function isViewerUriAllowed(uri: string): boolean {
  const u = uri.trim();
  if (!u || u.includes('/../') || u.endsWith('/..')) return false;
  return !/^(http:|javascript:|data:|vbscript:|about:|intent:)/i.test(u);
}
