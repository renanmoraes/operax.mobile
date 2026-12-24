#!/usr/bin/env node
// Captura as 8 telas do conjunto de envio da loja (store-assets/loja/envio) no tamanho
// nativo de cada aparelho: iPhone 6,9", Android, iPhone Duo (tela de fora e de dentro) e iPad 13".
//
// Pré-requisito: web do app exportado em modo demonstração, com a API num endereço morto
// (a captura nunca fala com produção), servido em qualquer servidor estático com volta
// para o index.html:
//   EXPO_PUBLIC_ALLOW_MOCK=1 EXPO_PUBLIC_API_URL=http://127.0.0.1:9 npx expo export -p web --output-dir <pasta>
// O `expo start --web` também serve, mas faz render no servidor a cada página e estoura
// a memória do Metro no meio da captura.
// Uso:
//   EXPO_WEB_URL=http://127.0.0.1:8082 node scripts/capture-store-sizes.mjs   # todos os aparelhos
//   node scripts/capture-store-sizes.mjs duo-outer ipad  # só alguns
//
// Sai em store-assets/raw/<aparelho>/<nome>.png, já no tamanho exato que o App Store
// Connect pede, com a faixa de status (9:41) composta no topo, porque o web não tem
// barra de status. Mesmo critério das capturas de iPhone em store-assets/raw/ios.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.EXPO_WEB_URL || 'http://127.0.0.1:8081';
const ROOT = path.resolve('store-assets/raw');

// Tamanho em pixels = o que o App Store Connect aceita; escala = densidade do aparelho.
// bar = altura da faixa de status em pontos.
const DEVICES = {
  ios: { px: [1320, 2868], scale: 3, bar: 62, ipad: false },
  android: { px: [1082, 2402], scale: 2, bar: 24, ipad: false },
  'duo-outer': { px: [1398, 2034], scale: 3, bar: 50, ipad: false },
  'duo-inner': { px: [2007, 2853], scale: 3, bar: 40, ipad: false },
  ipad: { px: [2064, 2752], scale: 2, bar: 24, ipad: true },
};

const wanted = process.argv.slice(2);
const targets = wanted.length ? wanted : Object.keys(DEVICES);
for (const t of targets) if (!DEVICES[t]) throw new Error(`aparelho desconhecido: ${t}`);

const wait = (page, ms) => page.waitForTimeout(ms);

async function hideToasts(page) {
  // Mensagens da demo (chat da equipe) chegam como aviso no topo; some pelo botão de fechar.
  // Clique sem force: com uma folha aberta, o clique forçado cai no fundo e fecha a folha.
  for (const b of await page.locator('[aria-label="Dispensar aviso"]').all()) await b.click({ timeout: 2000 }).catch(() => {});
}

async function tap(page, text, { exact = true, label = false } = {}) {
  const loc = (label ? page.getByLabel(text, { exact }) : page.getByText(text, { exact })).filter({ visible: true }).first();
  await loc.waitFor({ state: 'visible', timeout: 20000 });
  await loc.click({ force: true });
}

async function go(page, route, expect) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 120000 });
  if (expect) {
    await page.getByText(expect, { exact: false }).filter({ visible: true }).first()
      .waitFor({ state: 'visible', timeout: 30000 })
      .catch(async (err) => {
        await page.screenshot({ path: path.join(ROOT, `.falhou-${route.replace(/\W+/g, '_')}.png`) });
        throw err;
      });
  }
  await wait(page, 900);
}

// Navega dentro do app, sem recarregar (a empresa escolhida pelo cliente fica só na memória).
async function nav(page, route, expect) {
  await page.evaluate((r) => { history.pushState(null, '', r); dispatchEvent(new PopStateEvent('popstate', { state: null })); }, route);
  await page.getByText(expect, { exact: false }).filter({ visible: true }).first()
    .waitFor({ state: 'visible', timeout: 30000 });
  await wait(page, 1200);
}

async function enter(page, role) {
  await go(page, '/login');
  await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} });
  await go(page, role === 'staff' ? '/login' : '/client-login', 'Entrar direto');
  await wait(page, 1500);
  await tap(page, 'Entrar direto', { exact: false });
  await wait(page, 3000);
  // "Concluir" fecha a apresentação das permissões; "Agora não" fecha o convite para criar senha.
  for (const label of ['Concluir', 'Agora não']) {
    const b = page.getByText(label, { exact: true }).first();
    if (await b.isVisible().catch(() => false)) await b.click({ force: true });
  }
  await wait(page, 1500);
}

// Compõe a faixa de status (glifos de raw/status-bar-ref.png, uma captura antiga de iPhone guardada só para isso): fundo da cor da primeira linha da captura, 9:41 à esquerda,
// sinal/Wi-Fi/bateria à direita. Os glifos saem da faixa das capturas de iPhone
// (1320 px de largura): 9:41 em 102x41+164+76, ícones em 310x50+955+67.
const IPHONE_BAR = path.resolve('store-assets/raw/status-bar-ref.png');
function glyph(geom, width, out) {
  execFileSync('magick', [
    IPHONE_BAR, '-crop', geom, '+repage', '-colorspace', 'gray', '-negate', '-level', '10%,90%',
    '(', '+clone', '-fill', '#0b0f19', '-colorize', '100', ')', '+swap',
    '-alpha', 'off', '-compose', 'copy_opacity', '-composite', '-resize', `${width}x`, out,
  ]);
}
function compose(shotFile, outFile, dev) {
  const [W, H] = dev.px;
  const barPx = H - Math.round(H / dev.scale - dev.bar) * dev.scale;
  const dir = path.dirname(outFile);
  const time = path.join(dir, '.time.png');
  const icons = path.join(dir, '.icons.png');
  const k = dev.ipad ? 0.55 : barPx >= 150 ? 1 : 0.9;
  glyph('110x49+160+72', Math.round(110 * k), time);
  glyph('318x58+951+63', Math.round(318 * k), icons);
  const bg = execFileSync('magick', [shotFile, '-crop', `${W}x2+0+0`, '+repage', '-scale', '1x1!', '-format', '%[hex:p{0,0}]', 'info:']).toString().trim().slice(0, 6);
  const left = Math.round(W * (dev.ipad ? 0.03 : 0.1));
  // No Duo a câmera fica no canto de cima à direita da tela: os ícones terminam antes dela.
  const right = Math.round(W * (dev.ipad ? 0.03 : 0.15));
  const ty = Math.round((barPx - 49 * k) / 2);
  const iy = Math.round((barPx - 58 * k) / 2);
  execFileSync('magick', [
    '-size', `${W}x${barPx}`, `xc:#${bg}`,
    time, '-gravity', 'NorthWest', '-geometry', `+${left}+${ty}`, '-compose', 'over', '-composite',
    icons, '-gravity', 'NorthEast', '-geometry', `+${right}+${iy}`, '-compose', 'over', '-composite',
    shotFile, '-gravity', 'NorthWest', '-append',
    '-resize', `${W}x${H}!`, '-alpha', 'off', '-type', 'TrueColor', `PNG24:${outFile}`,
  ]);
  fs.rmSync(time); fs.rmSync(icons); fs.rmSync(shotFile);
}

async function shot(page, dev, outDir, name) {
  await hideToasts(page);
  await wait(page, 400);
  const raw = path.join(outDir, `.${name}.raw.png`);
  await page.screenshot({ path: raw });
  const out = path.join(outDir, `${name}.png`);
  compose(raw, out, dev);
  console.log('ok', path.relative(process.cwd(), out));
}

let failures = 0;
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'], executablePath: process.env.CHROME_PATH || undefined });
try {
  for (const key of targets) {
    const dev = DEVICES[key];
    const outDir = path.join(ROOT, key);
    fs.mkdirSync(outDir, { recursive: true });
    const viewport = { width: Math.round(dev.px[0] / dev.scale), height: Math.round(dev.px[1] / dev.scale) - dev.bar };
    const ua = dev.ipad
      ? 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
      : 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const context = await browser.newContext({ viewport, deviceScaleFactor: dev.scale, isMobile: true, hasTouch: true, userAgent: ua, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    const page = await context.newPage();
    page.on('pageerror', (e) => console.error(`erro na página (${key}): ${e.message.slice(0, 300)}`));

    // Cada tela tem uma segunda tentativa: a demo tem avisos com hora marcada que às vezes atrapalham o toque.
    const step = async (name, fn, again = true) => {
      try { await fn(); } catch (err) {
        if (again) { console.error(`tentando de novo ${key}/${name}`); return step(name, fn, false); }
        failures += 1;
        await page.screenshot({ path: path.join(outDir, `.falhou-${name}.png`) }).catch(() => {});
        console.error(`falhou ${key}/${name}: ${err.message.split('\n')[0]}`);
      }
    };
    const button = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first();
    const scrollSheetsToEnd = () => page.evaluate(() => {
      for (const d of document.querySelectorAll('div')) {
        if (d.scrollHeight > d.clientHeight + 5 && getComputedStyle(d).overflowY !== 'visible' && d.getBoundingClientRect().top > 80) d.scrollTop = d.scrollHeight;
      }
    });

    // Equipe
    await enter(page, 'staff');
    await step('staff-01-atendimento', async () => {
      await go(page, '/inbox', 'Atendimento');
      await shot(page, dev, outDir, 'staff-01-atendimento');
    });

    await step('staff-04-resumo-ia', async () => {
      await go(page, '/conversation/cv1', 'Maria Silva');
      await page.locator('[aria-label="Ver o resumo da conversa feito pela IA"]').first().click({ force: true });
      await page.getByText('Resumo da IA', { exact: true }).last().waitFor({ state: 'visible', timeout: 20000 });
      await wait(page, 2500);
      await shot(page, dev, outDir, 'staff-04-resumo-ia');
    });

    await step('staff-11-os', async () => {
      await nav(page, '/trabalho/os/os1', 'Troca de óleo');
      await shot(page, dev, outDir, 'staff-11-os');
    });

    await step('staff-12-resumo-dia', async () => {
      await nav(page, '/trabalho/resumo', 'Vendido hoje');
      await wait(page, 1500);
      await shot(page, dev, outDir, 'staff-12-resumo-dia');
    });

    await step('staff-06b-pdv-teclado', async () => {
      await nav(page, '/pdv', 'Carrinho vazio');
      const search = page.getByPlaceholder('Nome ou código do produto').first();
      await search.click({ force: true });
      await search.fill('Queijo');
      await tap(page, 'Queijo minas frescal');
      await tap(page, 'Por valor');
      for (const k of ['2', '0']) await button(k).click({ force: true });
      await wait(page, 600);
      await scrollSheetsToEnd();
      await shot(page, dev, outDir, 'staff-06b-pdv-teclado');
    });

    await step('staff-06c-pdv-troco', async () => {
      await tap(page, 'Pronto');
      await wait(page, 1200);
      const search = page.getByPlaceholder('Nome ou código do produto').first();
      await search.click({ force: true });
      await search.fill('Café');
      await tap(page, 'Café torrado', { exact: false });
      await wait(page, 1000);
      // O aviso da demo chega uns segundos depois e ficaria apagado atrás da folha: espera e fecha antes.
      await page.locator('[aria-label="Dispensar aviso"]').first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
      await hideToasts(page);
      await wait(page, 600);
      await tap(page, 'Receber');
      await page.getByText('Forma de pagamento', { exact: false }).filter({ visible: true }).first().waitFor({ timeout: 15000 });
      await wait(page, 800);
      await tap(page, 'Dinheiro');
      await wait(page, 600);
      const cash = page.getByRole('textbox').filter({ visible: true }).last();
      await cash.click({ force: true });
      await cash.fill('50');
      await cash.evaluate((el) => { el.blur(); window.getSelection()?.removeAllRanges(); });
      await wait(page, 900);
      await shot(page, dev, outDir, 'staff-06c-pdv-troco');
    });

    // Cliente
    await enter(page, 'client');
    // Demo do cliente tem 3 empresas; a Move Studio é a de treino e aulas.
    const studio = page.getByLabel('Entrar em Move Studio').filter({ visible: true }).first();
    await studio.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
    if (await studio.isVisible().catch(() => false)) { await studio.click(); await wait(page, 3000); }

    await step('client-03-aula', async () => {
      await nav(page, '/cliente/aula/b-class', 'Funcional em grupo');
      await shot(page, dev, outDir, 'client-03-aula');
    });

    await step('client-06-sessao', async () => {
      await nav(page, '/cliente/treino/sessao/w-a', 'Supino');
      await wait(page, 6000);
      // Execução em um botão por vez: inicia o exercício e conclui a primeira série, que abre o descanso cronometrado.
      const start = page.getByText('Iniciar exercício', { exact: true }).filter({ visible: true }).first();
      if (await start.isVisible().catch(() => false)) { await start.click({ force: true }); await wait(page, 2500); }
      const done = page.getByText(/^Concluir série/).filter({ visible: true }).first();
      if (await done.isVisible().catch(() => false)) await done.click({ force: true });
      await wait(page, 4500);
      await shot(page, dev, outDir, 'client-06-sessao');
    });

    await context.close();
  }
} finally {
  await browser.close();
}
if (failures) { console.error(`${failures} tela(s) falharam; veja os .falhou-*.png`); process.exit(1); }
