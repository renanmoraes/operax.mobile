import { isInternalOnlyPath, isViewerUriAllowed } from '../externalLinks';

describe('links de fora', () => {
  it('barra o visualizador em qualquer forma de link', () => {
    expect(isInternalOnlyPath('operax://visualizar?uri=https://mal.com&kind=pdf')).toBe(true);
    expect(isInternalOnlyPath('/visualizar?uri=x')).toBe(true);
    expect(isInternalOnlyPath('https://app.operax.digital/visualizar?uri=x')).toBe(true);
    expect(isInternalOnlyPath('visualizar')).toBe(true);
    expect(isInternalOnlyPath('/VISUALIZAR/')).toBe(true);
    expect(isInternalOnlyPath('operax:////visualizar?uri=x')).toBe(true);
    expect(isInternalOnlyPath('operax:visualizar?uri=x')).toBe(true);
    expect(isInternalOnlyPath('https://app.operax.digital//visualizar?uri=x')).toBe(true);
    expect(isInternalOnlyPath('operax://%76isualizar?uri=x')).toBe(true);
  });
  it('deixa passar as outras telas', () => {
    expect(isInternalOnlyPath('/codigo/entrar')).toBe(false);
    expect(isInternalOnlyPath('operax://conversation/123')).toBe(false);
    expect(isInternalOnlyPath('/visualizacoes')).toBe(false);
  });
  it('visualizador aceita https e arquivo local, nada mais', () => {
    expect(isViewerUriAllowed('https://api.operax.digital/x.pdf')).toBe(true);
    expect(isViewerUriAllowed('file:///data/user/0/digital.operax.mobile/cache/a.pdf')).toBe(true);
    expect(isViewerUriAllowed('file:///var/containers/Bundle/Application/X/Operax.app/a.pdf')).toBe(true);
    expect(isViewerUriAllowed('file:///data/user/0/digital.operax.mobile/cache/../../x')).toBe(false);
    expect(isViewerUriAllowed('http://mal.com/x')).toBe(false);
    expect(isViewerUriAllowed('javascript:alert(1)')).toBe(false);
  });
});
