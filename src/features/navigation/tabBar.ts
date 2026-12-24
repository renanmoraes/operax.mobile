/**
 * Barra de baixo da equipe. Atendimento fica sempre no começo e Mais sempre no fim; no meio entram até
 * {@link BAR_SLOTS} abas, escolhidas pelos apps que a empresa tem e pelo que a pessoa pode fazer.
 *
 * Cada tipo de negócio tem a sua ordem. Empresa com mais de um (academia que também vende) recebe a primeira
 * de cada um, depois a segunda de cada um, e assim por diante. A pessoa pode fixar uma aba no Perfil:
 * ela entra no lugar da última, se ainda não estiver na barra.
 */
export type BarItem = 'agenda' | 'pdv' | 'people' | 'notifications' | 'serviceOrders' | 'stock' | 'classes' | 'checkins' | 'summary' | 'kanban';

export const BAR_SLOTS = 3;

/** Tipos de negócio, na ordem de prioridade, com o app que identifica cada um. */
const PROFILES: { apps: string[]; items: BarItem[] }[] = [
  // Oficina, assistência, instalação: a OS é o trabalho do dia.
  { apps: ['service-orders', 'workshop'], items: ['serviceOrders', 'agenda', 'people'] },
  // Academia e estúdio: agenda, turma e quem entrou.
  { apps: ['fitness'], items: ['agenda', 'classes', 'checkins'] },
  // Loja, marketplace, mercado: venda e estoque.
  { apps: ['pos', 'inventory-catalog'], items: ['pdv', 'stock', 'people'] },
];
/** Clínica, salão e o resto: agenda e cadastro. Também completa a barra quando sobra lugar. */
const FALLBACK: BarItem[] = ['agenda', 'people', 'pdv', 'serviceOrders', 'classes', 'stock', 'notifications', 'kanban', 'summary', 'checkins'];

/** Itens que a pessoa pode fixar na barra, na ordem em que aparecem para escolher. */
export const PINNABLE: BarItem[] = ['agenda', 'pdv', 'people', 'serviceOrders', 'stock', 'classes', 'checkins', 'summary', 'kanban', 'notifications'];

export function chooseBar(input: { available: ReadonlySet<BarItem>; apps: readonly string[]; pinned?: BarItem | null }): BarItem[] {
  const { available, apps, pinned } = input;
  const matched = PROFILES.filter((p) => p.apps.some((a) => apps.includes(a))).map((p) => p.items);
  const ranked: BarItem[] = [];
  const longest = Math.max(0, ...matched.map((m) => m.length));
  for (let i = 0; i < longest; i++) for (const items of matched) if (items[i]) ranked.push(items[i]);
  ranked.push(...FALLBACK);

  const bar: BarItem[] = [];
  for (const item of ranked) {
    if (bar.length >= BAR_SLOTS) break;
    if (available.has(item) && !bar.includes(item)) bar.push(item);
  }
  if (pinned && available.has(pinned) && !bar.includes(pinned)) {
    if (bar.length >= BAR_SLOTS) bar[bar.length - 1] = pinned;
    else bar.push(pinned);
  }
  return bar;
}
