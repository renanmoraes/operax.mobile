/** Só abre destinos de cliente conhecidos; nunca uma rota de equipe ou um endereço externo. */
export function clientNotificationRoute(url: unknown): string | null {
  if (url === '/cliente/conquistas' || url === '/cliente/conquistas-lista') return url;
  if (typeof url !== 'string' || !/^\/cliente\/(servico|treino|chat)\/[a-zA-Z0-9_-]+$/.test(url)) return null;
  return url;
}
