import { mapApiConversation, mapApiMessage, mediaIdFrom } from '../mapConversation';

describe('mapConversation', () => {
  it('marca fila quando sem assigned', () => {
    const c = mapApiConversation(
      {
        id: '1',
        status: 'open',
        assigned_user_id: null,
        current_queue_name: 'Recepção',
        contact: { name: 'Maria' },
        service_window_expires_at: new Date(Date.now() + 3600_000).toISOString(),
      },
      'u1',
    );
    expect(c.ownership).toBe('queue');
    expect(c.segment).toBe('queue');
    expect(c.contactName).toBe('Maria');
    expect(c.within24h).toBe(true);
  });

  it('marca mine quando assigned ao user', () => {
    const c = mapApiConversation(
      {
        id: '2',
        status: 'open',
        assigned_user_id: 'u1',
        contact: { name: 'João' },
      },
      'u1',
    );
    expect(c.ownership).toBe('mine');
    expect(c.segment).toBe('active');
  });

  it('mapeia mensagem inbound/outbound', () => {
    const m = mapApiMessage(
      {
        id: 'm1',
        direction: 'inbound',
        type: 'text',
        body: 'oi',
        created_at: '2026-07-25T12:00:00.000Z',
      },
      'cv1',
    );
    expect(m.direction).toBe('in');
    expect(m.body).toBe('oi');
  });

  it('mídia sem legenda não vira texto da bolha', () => {
    const m = mapApiMessage({ id: 'm2', direction: 'inbound', type: 'image', body: null, media_id: 'x1', created_at: '2026-07-25T12:00:00.000Z' }, 'cv1');
    expect(m.type).toBe('image');
    expect(m.caption).toBeUndefined();
    expect(m.body).toBe('[image]');
  });

  it('mídia com legenda guarda a legenda', () => {
    const m = mapApiMessage({ id: 'm3', direction: 'outbound', type: 'image', caption: 'Olha o resultado', media_id: 'x2', created_at: '2026-07-25T12:00:00.000Z' }, 'cv1');
    expect(m.caption).toBe('Olha o resultado');
  });
});

describe('mensagens no formato atual da API', () => {
  it('lê body_text e message_type (a linha do tempo não manda body/type)', () => {
    const m = mapApiMessage({ id: '1', direction: 'inbound', message_type: 'text', body_text: 'Oi! Queria marcar um horário.', status: 'accepted', created_at: '2026-11-14T19:23:54Z' }, 'c');
    expect(m.body).toBe('Oi! Queria marcar um horário.');
    expect(m.type).toBe('text');
    expect(m.status).toBe('sent');
  });

  it('acha o id da mídia em media_url (relativo ou só o id); link externo não tem id', () => {
    expect(mediaIdFrom({ media_url: '/api/media/cd3e0e8d-950d-5a86-9d80-899af52e2432/redirect' })).toBe('cd3e0e8d-950d-5a86-9d80-899af52e2432');
    expect(mediaIdFrom({ media_url: 'cd3e0e8d-950d-5a86-9d80-899af52e2432' })).toBe('cd3e0e8d-950d-5a86-9d80-899af52e2432');
    expect(mediaIdFrom({ media_url: 'https://cdn.exemplo/x.pdf' })).toBeUndefined();
    const audio = mapApiMessage({ id: '2', direction: 'inbound', message_type: 'audio', media_url: 'cd3e0e8d-950d-5a86-9d80-899af52e2432', created_at: '2026-11-14T19:23:54Z' }, 'c');
    expect(audio.type).toBe('audio');
    expect(audio.mediaId).toBe('cd3e0e8d-950d-5a86-9d80-899af52e2432');
  });

  it('modelo sem texto salvo mostra o nome do modelo', () => {
    expect(mapApiMessage({ id: '3', direction: 'outbound', message_type: 'template', template_name: 'lembrete_consulta', created_at: '2026-11-14T19:23:54Z' }, 'c').body).toBe('Modelo: lembrete_consulta');
  });
});

describe('conversa de marketplace', () => {
  it('não tem janela de 24 h: responde enquanto o canal mantiver a conversa aberta', () => {
    const c = mapApiConversation(
      {
        id: 'h1',
        status: 'open',
        channel: 'hub:mercado-livre',
        assigned_user_id: 'u1',
        contact: { name: 'Comprador' },
        service_window_expires_at: new Date(Date.now() - 3600_000).toISOString(),
      },
      'u1',
    );
    expect(c.within24h).toBe(true);
    expect(c.channel).toBe('hub:mercado-livre');
  });
  describe('citação (responder do WhatsApp)', () => {
    const at = '2026-12-18T12:00:00.000Z';

    it('mensagem que respondeu a outra carrega a citação', () => {
      const reply = { id: 'm0', direction: 'outbound', message_type: 'text', text: 'Qual dia fica melhor?' };
      const m = mapApiMessage({ id: 'm1', direction: 'inbound', message_type: 'text', body_text: 'Quinta', reply_to: reply, created_at: at }, 'cv1');
      expect(m.replyTo).toEqual(reply);
    });

    it('mensagem sem citação não ganha o campo', () => {
      const m = mapApiMessage({ id: 'm1', direction: 'inbound', message_type: 'text', body_text: 'oi', created_at: at }, 'cv1');
      expect('replyTo' in m).toBe(false);
    });

    it('citação não disponível chega como está, para a tela mostrar "não está neste histórico"', () => {
      const m = mapApiMessage({ id: 'm1', direction: 'inbound', message_type: 'text', body_text: 'oi', reply_to: { id: null, unavailable: true }, created_at: at }, 'cv1');
      expect(m.replyTo).toEqual({ id: null, unavailable: true });
    });

    it('só ganha "quotable" a mensagem com id da Meta, desta conversa e que saiu', () => {
      const ok = mapApiMessage({ id: 'm1', conversation_id: 'cv1', direction: 'inbound', message_type: 'text', body_text: 'oi', external_message_id: 'wamid.1', status: 'delivered', created_at: at }, 'cv1');
      expect(ok.quotable).toMatchObject({ id: 'm1', direction: 'inbound', text: 'oi' });
      const semMeta = mapApiMessage({ id: 'm2', conversation_id: 'cv1', direction: 'inbound', message_type: 'text', body_text: 'oi', created_at: at }, 'cv1');
      expect(semMeta.quotable).toBeUndefined();
      const outra = mapApiMessage({ id: 'm3', conversation_id: 'cv2', direction: 'inbound', message_type: 'text', body_text: 'oi', external_message_id: 'wamid.3', created_at: at }, 'cv1');
      expect(outra.quotable).toBeUndefined();
      const falhou = mapApiMessage({ id: 'm4', conversation_id: 'cv1', direction: 'outbound', message_type: 'text', body_text: 'oi', external_message_id: 'wamid.4', status: 'failed', created_at: at }, 'cv1');
      expect(falhou.quotable).toBeUndefined();
    });
  });
});

describe('mapApiMessage: nada de balão vazio', () => {
  const base = { id: 'm9', direction: 'outbound', created_at: '2026-12-19T10:00:00Z' };

  it('localização vira cartão com coordenadas, nome e endereço', () => {
    const m = mapApiMessage({ ...base, message_type: 'location', body_text: null, location_latitude: '-19.92', location_longitude: '-43.94', location_name: 'Loja', location_address: null }, 'c1');
    expect(m).toMatchObject({ type: 'location', body: 'Loja', location: { latitude: -19.92, longitude: -43.94, name: 'Loja' } });
  });

  it('localização sem nome nem endereço ainda diz o que é', () => {
    const m = mapApiMessage({ ...base, message_type: 'location', body_text: null, location_latitude: '0', location_longitude: '0' }, 'c1');
    expect(m.type).toBe('location');
    expect(m.body).toBe('Localização');
  });

  it('coordenada ilegível ou fora da faixa não vira mapa', () => {
    for (const [lat, lng] of [['abc', '1'], ['91', '1'], [null, null]] as const) {
      const m = mapApiMessage({ ...base, message_type: 'location', location_latitude: lat, location_longitude: lng }, 'c1');
      expect(m).toMatchObject({ type: 'text', body: 'Localização' });
    }
  });

  it('apagada e tipo sem texto também aparecem escritos', () => {
    expect(mapApiMessage({ ...base, message_type: 'deleted', body_text: null }, 'c1').body).toBe('Mensagem apagada');
    expect(mapApiMessage({ ...base, message_type: 'unsupported', body_text: null }, 'c1').body).toBe('Mensagem sem texto');
    // Documento ainda sem arquivo baixado: o corpo vira nome do arquivo, então não leva o texto padrão.
    expect(mapApiMessage({ ...base, message_type: 'document', body_text: null }, 'c1').body).toBe('');
  });
});

it('mensagem que falhou ou não saiu não aparece como entregue', () => {
  const base = { id: 'm10', direction: 'outbound', message_type: 'text', body_text: 'oi' };
  expect(mapApiMessage({ ...base, status: 'failed' }, 'c1').status).toBe('failed');
  expect(mapApiMessage({ ...base, status: 'pending' }, 'c1').status).toBe('sending');
});

it('mensagem da equipe que falhou traz o motivo e se dá para reenviar', () => {
  const base = { id: 'm11', direction: 'outbound', message_type: 'video', body_text: null, status: 'failed' };
  const failed = mapApiMessage({ ...base, payload_json: { reason: 'video_compactacao_falhou', meta_error_message: 'Falha ao compactar o vídeo.' } }, 'c1');
  expect(failed.failure).toMatchObject({ retriable: true, template: false });
  expect(failed.failure?.label).toBeTruthy();
  // Cancelada: diz que foi cancelada, sem Reenviar. Apagada: sem linha de falha.
  // Como o cancelamento grava: status cancelled + deleted_at; para quem não é gestor o tipo chega como 'deleted'.
  const cancelled = mapApiMessage({ ...base, status: 'cancelled', deleted_at: '2026-12-28T10:00:00Z', message_type: 'deleted' }, 'c1');
  expect(cancelled.failure).toBeUndefined();
  expect(cancelled.body).toBe('Envio cancelado');
  // Gestor recebe o conteúdo: linha "Envio cancelado", sem Reenviar.
  expect(mapApiMessage({ ...base, status: 'cancelled', deleted_at: '2026-12-28T10:00:00Z' }, 'c1').failure).toMatchObject({ label: 'Envio cancelado', retriable: false });
  // Falha apagada: sem linha de falha, mas marcada como excluída.
  const gone = mapApiMessage({ ...base, deleted_at: '2026-12-28T10:00:00Z' }, 'c1');
  expect(gone.failure).toBeUndefined();
  expect(gone.deleted).toBe(true);
  // Modelo de autenticação: o código não fica guardado, não tem Reenviar.
  expect(mapApiMessage({ ...base, message_type: 'template', template_name: 'codigo', payload_json: { meta_error: 131000, components: [{ type: 'omitido' }] } }, 'c1').failure?.retriable).toBe(false);
  expect(mapApiMessage({ ...base, message_type: 'template', template_name: 'lembrete' }, 'c1').failure?.template).toBe(true);
  expect(mapApiMessage({ ...base, status: 'delivered' }, 'c1').failure).toBeUndefined();
  expect(mapApiMessage({ ...base, direction: 'inbound' }, 'c1').failure).toBeUndefined();
});
