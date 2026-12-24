/**
 * Lê um número digitado respeitando o separador do idioma: em português e espanhol a vírgula é decimal
 * e o ponto separa milhar ("1.000" = mil); em inglês, o contrário. Se a pessoa usa só o outro sinal,
 * uma vez e sem formar grupo de milhar ("12.5" em português), vale como decimal.
 * Nulo quando o texto não é um número que dá para ler sem dúvida.
 */
export function parseDecimal(raw: string, decimalSep: ',' | '.' = ','): number | null {
  const clean = raw.trim().replace(/\s/g, '');
  if (!clean || /[^\d,.]/.test(clean)) return null;
  const thousandSep = decimalSep === ',' ? '.' : ',';
  const esc = (c: string) => (c === '.' ? '\\.' : c);
  let normalized: string;
  if (clean.includes(decimalSep)) {
    const [int, dec, ...rest] = clean.split(decimalSep);
    if (rest.length || !/^\d*$/.test(dec)) return null;
    if (int.includes(thousandSep) && !new RegExp(`^\\d{1,3}(${esc(thousandSep)}\\d{3})+$`).test(int)) return null;
    normalized = `${int.split(thousandSep).join('') || '0'}.${dec}`;
  } else if (clean.includes(thousandSep)) {
    if (new RegExp(`^\\d{1,3}(${esc(thousandSep)}\\d{3})+$`).test(clean)) normalized = clean.split(thousandSep).join('');
    else if (clean.split(thousandSep).length === 2) normalized = clean.replace(thousandSep, '.');
    else return null;
  } else {
    normalized = clean;
  }
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

/** Separador decimal do idioma do app. */
export const decimalSepOf = (language: string | undefined): ',' | '.' => (language?.startsWith('en') ? '.' : ',');
