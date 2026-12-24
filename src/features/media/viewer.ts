import { Asset } from 'expo-asset';
import { router } from 'expo-router';
import { Linking, Platform } from 'react-native';
import { cacheDirectory, downloadAsync } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

export type ViewerKind = 'image' | 'pdf';

/** Endereço de um arquivo embutido no app (require), para abrir no visualizador. */
export function assetUri(mod: number): string {
  return Asset.fromModule(mod).uri;
}

export type ViewerItem = { kind: ViewerKind; uri: string; title?: string };

/**
 * O que o visualizador mostra fica só na memória do app; a rota leva um código aleatório. Assim um link de fora
 * (operax://visualizar?… em qualquer grafia) não tem como mandar o app abrir uma página ou imagem escolhida por outro.
 */
const pending = new Map<string, ViewerItem>();
const MAX_PENDING = 20;

function newKey(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
}

/** O item que o app guardou para este código, ou nada. */
export function viewerItem(key: string | undefined): ViewerItem | null {
  return key ? pending.get(key) ?? null : null;
}

/** Abre foto (com zoom) ou PDF em tela cheia dentro do app. */
export function openViewer(params: ViewerItem) {
  const key = newKey();
  pending.set(key, { kind: params.kind, uri: params.uri, title: params.title ?? '' });
  while (pending.size > MAX_PENDING) pending.delete(pending.keys().next().value as string);
  router.push({ pathname: '/visualizar', params: { k: key } });
}

function safeName(title: string | undefined, kind: ViewerKind) {
  const base = (title || (kind === 'pdf' ? 'documento' : 'foto')).replace(/[^\p{L}\p{N}._ -]+/gu, '').trim() || 'arquivo';
  const ext = kind === 'pdf' ? '.pdf' : '.jpg';
  return base.toLowerCase().endsWith(ext) ? base : base + ext;
}

/** Garante uma cópia local (baixa se for link) e devolve o caminho no aparelho. */
export async function ensureLocalFile(uri: string, kind: ViewerKind, title?: string): Promise<string> {
  if (uri.startsWith('file:')) return uri;
  const target = `${cacheDirectory}${Date.now()}-${safeName(title, kind)}`;
  const { uri: local } = await downloadAsync(uri, target);
  return local;
}

/** Compartilhar / salvar o arquivo (no iPhone, inclui "Salvar em Arquivos" e "Salvar imagem"). */
export async function shareFile(uri: string, kind: ViewerKind, title?: string) {
  if (Platform.OS === 'web') {
    globalThis.open?.(uri, '_blank');
    return;
  }
  if (!(await Sharing.isAvailableAsync())) return;
  const local = await ensureLocalFile(uri, kind, title);
  await Sharing.shareAsync(local, {
    mimeType: kind === 'pdf' ? 'application/pdf' : 'image/jpeg',
    UTI: kind === 'pdf' ? 'com.adobe.pdf' : 'public.jpeg',
    dialogTitle: title,
  });
}

/** É PDF? Pelo nome do arquivo ou pelo link. */
export function isPdf(name?: string, uri?: string): boolean {
  const re = /\.pdf($|[?#])/i;
  return re.test(name ?? '') || re.test(uri ?? '');
}

/**
 * Abre um documento: PDF no visualizador do app; os outros (Word, planilha…) não dá para
 * desenhar aqui, então vão para "Abrir com…" do celular (ou nova aba, no navegador).
 */
export async function openDocument(uri: string, name: string): Promise<void> {
  if (isPdf(name, uri)) {
    openViewer({ kind: 'pdf', uri, title: name });
    return;
  }
  if (Platform.OS === 'web') {
    globalThis.open?.(uri, '_blank');
    return;
  }
  const clean = name.replace(/[^\p{L}\p{N}._ -]+/gu, '').trim() || 'arquivo';
  const local = uri.startsWith('file:') ? uri : (await downloadAsync(uri, `${cacheDirectory}${Date.now()}-${clean}`)).uri;
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(local, { dialogTitle: name });
  else await Linking.openURL(local);
}

