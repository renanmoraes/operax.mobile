# Gravação de treino no app (padrão Strava)

Quem vê: aluno com o Fitness liberado pela empresa (`capabilities.training`) e cadastrado como aluno. Sem isso, a tela Treinar explica que o recurso depende do plano de treino.

## Fluxo

1. **Treino › Treinar agora** abre o hub: primeiro o treino do plano para hoje, abaixo o treino livre (Corrida, Caminhada, Pedalada, Musculação, Natação, Outro treino).
2. **Gravação** (`src/features/fitness/Recorder.tsx`): mapa com o caminho e a posição, cronômetro grande, ritmo médio (ou velocidade), distância, ritmo atual, subida, altitude e parciais por km no tempo em movimento. Pausa → **Continuar** ou **Fim**. Botão **Travar** para guardar o celular no bolso. Ajustes: tela sempre acesa, mostrar mapa, velocidade em vez de ritmo (ficam salvos no aparelho).
3. **Salvar treino**: resumo com o caminho, nome (treino livre), "Como foi o treino?" (Ótimo, Bom, Normal, Difícil, Pesado demais), esforço de 1 a 10 e anotações para o professor. Descartar pede confirmação.
4. **Histórico**: cada treino abre o detalhe com o caminho, os números, o "como foi" e as parciais.

Esportes sem GPS (musculação, natação, outro) gravam só o tempo e o "como foi".

## O que o Operax faz além do Strava

- **Treino guiado pelo professor**: na parte de corrida/bike da ficha, a gravação mostra a etapa da vez (aquecimento, tiro 2 de 4, recuperação), quanto falta, o alvo (ritmo, zona, esforço) e se o ritmo está no alvo; passa sozinha para a próxima pelo tempo ou pela distância, vibra e fala. Botão **Próxima** para pular.
- **Avisos de voz**: cada km (bike: a cada 5 km) com parcial e ritmo médio, troca de etapa, pausa e retomada.
- **Pausa automática** (ligada na bike, opcional na corrida): parado 12 s, pausa; anda, volta. O tempo parado até pausar não conta.
- **Duas vistas**: mapa ou números grandes, com um toque. Pausado, a faixa fica laranja (visível de longe).
- **Musculação com descanso**: conta as séries e marca o descanso (1:00, 1:30, 2:00, +15 s, pular), vibra e avisa no fim. As séries vão para o professor.
- **Tipo de treino** ao salvar (regenerativo, longão, intervalado, ritmo, prova; força, hipertrofia, condicionamento, mobilidade).
- Hub com um toque por esporte e troca de esporte na tela de largada.

## Para onde vai

| Origem | Rota | Fica |
|---|---|---|
| Parte da ficha (corrida/bike) | `POST /api/public/portal/fitness/results` com `recording.track` | Resultado do treino do dia + sessão "Celular" com a trilha |
| Treino livre | `POST /api/public/portal/fitness/activities` | Atividade "Celular" no histórico, sem resultado de ficha; o `summary_json` guarda esporte real, título, sensação, esforço e anotações |

A trilha leva `t` (s desde a largada), `dist` (m) e, com GPS, `lat`, `lon` e `alt` (até 1500 pontos). O backend guarda nas amostras da atividade, e o detalhe do histórico (`history/entry/detail`) devolve o `route` para o mapa, para o aluno e para o professor.

## Zona com o número do aluno

Etapa por zona (Z1 a Z5) usa `target_resolutions` do treino, calculado pelo servidor: com o teste de 3 km lançado no perfil, a ficha mostra ritmo e velocidade na esteira; sem o teste, os batimentos. Na gravação com GPS o alvo é o ritmo, com o aviso de rápido ou lento; gravando sem GPS (esteira), o alvo aparece em km/h. A Z5 não tem limite do lado rápido.

## Enviar para o relógio

Na ficha, **Enviar para o relógio** manda o treino do dia para a Garmin. Sem conexão, o botão vira **Conectar Garmin e enviar**: abre a autorização e envia quando o aluno volta.

### Apple Watch

No iPhone com iOS 17 ou mais novo (relógio com watchOS 10), a ficha mostra também **Enviar para o Apple Watch**. O treino vai direto do iPhone para o app Exercício do relógio, pelo WorkoutKit, sem passar pelo servidor e sem conta para conectar: na primeira vez o iPhone pergunta se o Operax pode enviar treinos.

- **O que vai:** corrida, bike e remo, com aquecimento, repetições, recuperação e desaquecimento, e o alvo da etapa (ritmo, batimentos ou potência). Força, WOD, Hyrox, natação, multiesporte e texto livre ainda não vão, e nesses o botão não aparece.
- **Quando aparece no relógio:** no dia do treino. Enviar de novo troca o treino que ainda não foi feito.
- **Onde mora:** `src/features/fitness/appleWatch.ts` monta as etapas; `modules/operax-watch` (Swift) agenda. Só existe no app gerado pelo EAS, não no Expo Go.
- **Falta provar:** compilar no EAS e testar num iPhone com Apple Watch. Aqui só rodaram os testes da montagem e a tela com o módulo simulado.

## Sem internet e sem bateria

- Sem conexão ao salvar: vai para a fila do aparelho e sobe sozinho quando a internet volta (mesma chave, não duplica).
- O treino em andamento é salvo como rascunho no banco local a cada ~10 s e a cada pausa. Se o Android fechar o app no meio da corrida, ao reabrir a gravação aparece **Treino não salvo · Retomar**.

## Mapa no Android

No iPhone o mapa é o Apple Maps, sem configuração. No Android o Google Maps exige chave própria do app: defina `GOOGLE_MAPS_ANDROID_API_KEY` no ambiente do build (EAS: `eas env:create`), lida em `app.config.js`. **Sem a chave, o app desenha o caminho numa grade, sem o mapa por baixo** (o Google mostraria um quadro vazio). No Expo Go do Android também vale o desenho.

## Limites conhecidos

- GPS só com o app aberto (tela acesa ou travada pelo botão Travar). Gravar com a tela do celular bloqueada precisa de localização em segundo plano, que só funciona no app gerado pelo EAS.
- O painel web do professor ainda não desenha o mapa do caminho (o dado já vem no detalhe da atividade).
