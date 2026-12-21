import { clientNotificationRoute } from '../clientNotificationRoute';

describe('Destinos das notificações do cliente', () => {
  it('abre apenas telas de cliente conhecidas', () => {
    expect(clientNotificationRoute('/cliente/servico/4b4c5af0-8ddd-4b40-b017-428eea594655')).toBe('/cliente/servico/4b4c5af0-8ddd-4b40-b017-428eea594655');
    expect(clientNotificationRoute('/cliente/conquistas')).toBe('/cliente/conquistas');
  });
  it('recusa destinos externos, telas de equipe e conteúdo de consulta ou fragmento', () => {
    for (const value of [null, {}, 'https://externo.invalid', '//externo.invalid', '/notifications', '/cliente/servico/os?token=segredo', '/cliente/chat/empresa#qualquer']) expect(clientNotificationRoute(value)).toBeNull();
  });
});
