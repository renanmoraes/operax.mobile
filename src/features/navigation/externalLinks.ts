/** Telas que só abrem por dentro do app, nunca por link de fora (operax://… ou https://app.operax.digital/…). */
const INTERNAL_ONLY = ['/visualizar'];

/** `path` como o sistema entrega: com ou sem esquema e domínio. */
export function isInternalOnlyPath(path: string): boolean {
  let p = path.trim();
  const web = /^https?:\/\/[^/?#]*/i.exec(p);
  if (web) p = p.slice(web[0].length);
  // operax://visualizar?… : no esquema do app, o "domínio" já é a tela.
  else p = p.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  if (!p.startsWith('/')) p = `/${p}`;
  const route = p.split(/[?#]/)[0].replace(/\/+$/, '').toLowerCase();
  return INTERNAL_ONLY.some((r) => route === r || route.startsWith(`${r}/`));
}

/** Endereço que o visualizador aceita: https, ou arquivo nas pastas do próprio app. */
export function isViewerUriAllowed(uri: string, appDirs: readonly (string | null | undefined)[]): boolean {
  const u = uri.trim();
  if (/^https:\/\//i.test(u)) return true;
  if (/^blob:/i.test(u)) return true;
  if (u.startsWith('file://')) return appDirs.some((d) => !!d && u.startsWith(d)) && !u.includes('/../');
  return false;
}
