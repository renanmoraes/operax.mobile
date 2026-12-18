# Atendimento no celular

O app tem o mesmo poder do atendimento do Operax web, nas mesmas rotas e permissões.

| Recurso | Onde aparece | Rota | Permissão |
|---|---|---|---|
| Vários números/canais | Selo colorido no card e no topo da conversa; filtro "Todos os números" no atendimento (só com mais de um número) | `GET /api/conversations/inbox-connections`, filtro `connection_id` | `conversations:read_own` |
| Minhas, Fila e Equipe | Abas do atendimento, com contador. **Equipe** mostra todas as conversas em andamento e o nome de quem atende | `GET /api/conversations` (`inbox_view=active&scope=all` na Equipe), `GET /api/conversations/view-counts` | Minhas e Fila: `conversations:read_own`; Equipe: `conversations:read_all` |
| Filtros | Botão ao lado das abas: não lidas, fila e, na Equipe, atendente. Tocar em alguém em "Equipe agora" abre a Equipe filtrada nessa pessoa | `assigned_to`, `queue_id`, `read_state` (na Equipe, no servidor; em Minhas e Fila, no aparelho) | fila: `queues:read` |
| Equipe agora | Pílula "N online" no topo do atendimento | `GET /api/users/team-presence` (a cada 60 s) | `users:view_availability` |
| Minha disponibilidade | Dentro do painel "Equipe agora" (Indisponível pede confirmação) | `GET/PATCH /api/users/me/availability` | `users:view_availability` |
| Transferir para atendente | ⋯ › Transferir › Atendente (quem está com o Operax fechado não pode ser escolhido; janela de 24 h fechada só deixa fila). Sem `users:view_availability`, a lista vem de `GET /api/users/search` (`chat:read`) ou `GET /api/users` (`users:read`), sem os indicadores de presença | `POST /:id/transfer` | `conversations:transfer` |
| Transferir para fila | ⋯ › Transferir › Fila | `POST /:id/transfer-queue`, `GET /api/queues` | `conversations:send_handoff` + `queues:read` |
| Resumo da IA | Botão roxo de brilho no topo da conversa | campos `ai_summary*` do `GET /:id`, `POST /:id/summary/regenerate`, `POST /:id/summary/feedback`, socket `conversation.summary` | `ai:use` + app `ia` instalado |
| Sugestões de resposta | Pílulas acima do campo (2 s depois de mensagem do cliente, ou "Sugerir resposta") | `POST /:id/copilot/suggest`, `/copilot/feedback` | idem |
| Melhorar texto | Com 40+ caracteres no rascunho | `POST /:id/copilot/polish-draft` | idem |
| Agendar | ⋯ › anexos › Agendar (já existia) | `/api/scheduling/*` | `bookings:create` |
| Mensagem citada | No alto do balão, quando o cliente (ou a equipe) usou o "responder" do WhatsApp: quem escreveu, o texto ou o tipo (Foto, Áudio…) e a miniatura da foto. Tocar leva à mensagem original, se ela está carregada | `reply_to` de cada mensagem em `GET /:id/timeline` | `conversations:read_own` |
| Responder citando | Arrastar a mensagem para o meio da tela, ou segurar o dedo nela › Responder. A barra "Respondendo a…" fica acima do campo (X cancela) e a citação vai no texto, na foto/documento/câmera e no áudio gravado | `POST /:id/messages` e `/messages/media` com `reply_to_message_id` | `conversations:send_message` (e `send_media` para anexo) |

Regras:
- A cor do número vem do id (a mesma em todas as telas). Com um número só, nada muda na tela.
- A IA só propõe: sugestão e texto melhorado vão para o campo, quem envia é a pessoa.
- "Atendendo" exige disponível **e** conectado (web ou app). Disponível com tudo fechado aparece como aviso.
- Código: `src/features/attendance/` e `src/shared/api/attendance.api.ts`. Textos no namespace `attendance`.
- Abrir a conversa de outro atendente não marca como lida: a leitura vale para a equipe toda e apagaria o aviso de quem atende.
- Responder citando só vale no WhatsApp, com o campo liberado (conversa com você, janela de 24 h aberta) e em mensagem que já passou pelo WhatsApp (tem `external_message_id`), é desta conversa e não foi apagada. Reação, aviso do sistema e mensagem que não saiu ficam de fora. Código: `src/features/chat/` (`replyTarget`, `replyPreview`, `swipeReply`, `ReplyQuote`, `ReplyBar`, `SwipeToReply`).
- A citação precisa do backend que devolve `reply_to` na timeline e aceita `reply_to_message_id`; sem ele, o app mostra e envia como antes (sem citação). No multipart, `reply_to_message_id` e `caption` vêm antes do arquivo.
- A aba Equipe relê no máximo a cada 2 s com os eventos ao vivo. O contador não relê por evento (a contagem é pesada no servidor), só a cada minuto.
