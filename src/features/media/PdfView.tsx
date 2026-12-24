import { createElement, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { readAsStringAsync, EncodingType } from 'expo-file-system/legacy';
import { WebView } from 'react-native-webview';
import { Button, T } from '@/src/design-system/ui';
import { colors } from '@/src/design-system/tokens';
import i18n from '@/src/i18n';
import { ensureLocalFile } from './viewer';

/**
 * PDF.js 4.10.38 (corrige a falha CVE-2024-4367 da 3.x), build "legacy" para WebView mais antigo.
 * Vem do jsDelivr, mas só roda se o arquivo bater com o hash do pacote oficial do npm: um CDN
 * comprometido não consegue rodar código dentro do leitor. Trocar a versão = trocar os dois hashes.
 */
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/';
const PDFJS_LIB = { file: 'pdf.min.mjs', sha384: 'sha384-z/XbAtvhBXJoK+yvYimnFuTCF6/2wTCDSIFD09/HtIfwFtvDKOMdAe5Z3wOChkmW' };
const PDFJS_WORKER = { file: 'pdf.worker.min.mjs', sha384: 'sha384-vbNBYP03jHFPlgtK4qSXtazEmGfmpTWlSsfq9OiU20MroW/Q9TbaEXiM7PpeWg+6' };

/**
 * Página que desenha o PDF com o PDF.js (só a biblioteca vem da internet; o arquivo
 * vai embutido em base64 e não sai do aparelho). Usada no Android, cujo WebView não abre PDF.
 */
export function pdfJsHtml(base64: string) {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes">
<style>html,body{margin:0;background:#eef1f6}canvas{display:block;width:calc(100% - 24px);height:auto;margin:12px auto;background:#fff;border-radius:6px;box-shadow:0 2px 10px rgba(12,18,34,.12)}</style>
</head><body><script type="module">
const say = (m) => window.ReactNativeWebView && window.ReactNativeWebView.postMessage(m);
async function verified(file, hash) {
  const buf = await (await fetch('${PDFJS}' + file, { credentials: 'omit' })).arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-384', buf));
  let bin = '';
  for (let i = 0; i < digest.length; i++) bin += String.fromCharCode(digest[i]);
  if ('sha384-' + btoa(bin) !== hash) throw new Error('pdfjs hash');
  return URL.createObjectURL(new Blob([buf], { type: 'text/javascript' }));
}
try {
  const lib = await import(await verified('${PDFJS_LIB.file}', '${PDFJS_LIB.sha384}'));
  lib.GlobalWorkerOptions.workerSrc = await verified('${PDFJS_WORKER.file}', '${PDFJS_WORKER.sha384}');
  const raw = atob('${base64}'), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const pdf = await lib.getDocument({ data: bytes, isEvalSupported: false }).promise;
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n), vp = page.getViewport({ scale: 2 });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; document.body.appendChild(c);
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  }
  say('ok');
} catch (e) { say('error'); }
</script></body></html>`;
}

/** PDF dentro do app com rolagem e zoom de pinça. iPhone: leitor do próprio sistema; Android: PDF.js; web: leitor do navegador. */
export function PdfView({ uri, title, onShare }: { uri: string; title?: string; onShare: () => void }) {
  const { t } = useTranslation('client');
  const [html, setHtml] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let alive = true;
    (async () => {
      try {
        const local = await ensureLocalFile(uri, 'pdf', title);
        const b64 = await readAsStringAsync(local, { encoding: EncodingType.Base64 });
        if (alive) setHtml(pdfJsHtml(b64));
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [uri, title]);

  if (failed) {
    return (
      <View style={styles.center}>
        <T role="title">{t('viewer.cannotOpen')}</T>
        <T role="callout" tone="muted" style={{ textAlign: 'center' }}>{t('viewer.canOpenElsewhere')}</T>
        <Button label={t('viewer.openElsewhere')} icon="share-outline" onPress={onShare} style={{ marginTop: 6 }} />
      </View>
    );
  }

  if (Platform.OS === 'web') {
    return createElement('iframe', { src: uri, title: title || i18n.t('client:viewer.document'), style: { border: 0, width: '100%', height: '100%', background: '#eef1f6' } });
  }

  return (
    <View style={{ flex: 1 }}>
      <WebView
        style={{ flex: 1, backgroundColor: '#eef1f6' }}
        // Tudo passa pela regra abaixo: fora da lista, o iPhone entregaria o link ao sistema e sairia do app.
        originWhitelist={['*']}
        // O PDF não navega para fora: link dentro do documento não troca a página do leitor.
        onShouldStartLoadWithRequest={(r) => r.url === 'about:blank' || (Platform.OS === 'ios' && !r.navigationType?.includes('click') && r.url.startsWith('https://')) || r.url.startsWith('https://localhost/') || r.url === uri || r.url.startsWith('file:') || r.url.startsWith('data:')}
        source={Platform.OS === 'android' ? (html ? { html, baseUrl: 'https://localhost/' } : { html: '<html></html>' }) : { uri }}
        allowFileAccess
        allowingReadAccessToURL={uri.startsWith('file:') ? uri : undefined}
        onLoadEnd={() => Platform.OS === 'ios' && setLoading(false)}
        onMessage={(e) => {
          if (e.nativeEvent.data === 'error') setFailed(true);
          setLoading(false);
        }}
        onError={() => setFailed(true)}
        setBuiltInZoomControls
        setDisplayZoomControls={false}
      />
      {loading ? (
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24, backgroundColor: '#eef1f6' },
});
