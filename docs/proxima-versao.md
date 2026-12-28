# Versões do app (1.3.0 nas lojas, 1.3.1 em análise)

Estado em 14/12/2026. **Android 1.3.0 (versionCode 13, commit 36536b4) enviado para produção na Google Play**; aparece na loja depois da análise da Google. A 12 foi montada sem a Zepp e não deve ser enviada. **A Apple aprovou a 1.2.0 (build 10) em 14/12/2026 e ela está na App Store.** A 1.3.0 do iPhone (build 12) foi enviada para análise em 14/12/2026 e publica sozinha ao aprovar.

No mesmo dia saiu uma atualização remota só para o iPhone 1.2.0 (branch `fix/ios-apple-watch-conectado`): Apple Watch conectado pelo Saúde e leitura dos treinos ao abrir o app. Já está nesta branch. O Android 1.3.0 (13) foi montado antes e ainda não lê o Health Connect sozinho: mandar por atualização remota quando a Google liberar.

**Atualização remota da 1.3.0 publicada em 14/12/2026** para iPhone e Android (commit 81ad541), com o servidor 2.181.0 no ar: abas Minhas, Fila e Equipe, "Colar código" e COROS só com corrida e bike. Quem está na 1.2.0 não recebe.

**Segunda atualização remota da 1.3.0, publicada em 14/12/2026 às 14:36** (commit ab1e179, grupo 183e1422), com o servidor 2.183.0 no ar: BETTDOW em Dispositivos e apps (modelo e por onde o treino chega) e o nome Fitbeing nos treinos lidos do Health Connect e do Saúde. Só código de tela, sem mudança nativa. Precisa do servidor 2.183.0 no ar; com servidor mais antigo a linha não aparece. Nenhum relógio BETTDOW foi testado.

**Terceira atualização remota da 1.3.0, publicada em 15/12/2026** (commit 15ef05f, grupo 9419623e), para iPhone e Android. Muda o chat do atendimento: o campo de mensagem cresce até cinco linhas enquanto a pessoa digita, e a conversa desce sozinha na mensagem nova quando a pessoa está no fim. Lendo as antigas, a tela fica parada e o botão mostra quantas chegaram. O campo maior vale também para o chat da equipe e o do aluno. Só código de tela, sem servidor novo. Testado na versão web; falta conferir num iPhone e num Android de verdade.

**Quarta atualização remota da 1.3.0, publicada em 15/12/2026** (commit 328a166, grupo c7006279), para iPhone e Android. A foto, o vídeo e o documento do atendimento aparecem no balão (antes ficava só o desenho de foto) e abrem ao tocar. O link do arquivo é guardado por 4 minutos, antes de vencer. O áudio gravado no iPhone era recusado pelo servidor (o iPhone manda `audio/x-m4a`); essa parte é do servidor e sai na release do backend, não nesta atualização.

**Quinta atualização remota da 1.3.0, publicada em 16/12/2026** (commit 988d53c, grupo f241e825), para iPhone e Android. O app abre sem internet: entra na hora com o último perfil confirmado e só sai da conta se o servidor recusar a sessão (401/403); antes, sem rede caía no login e a abertura esperava até 30 s. O que as telas carregaram fica no celular por conta e empresa (7 dias, 4 MB) e aparece sem internet (`docs/offline.md`). Só código de tela, sem servidor novo. Testado na versão web com a API desligada; falta conferir num iPhone e num Android de verdade. Quem atualizar precisa abrir uma vez com internet para o perfil ficar guardado.

**Sexta atualização remota da 1.3.0, publicada em 16/12/2026** (commit 1ecdd08, grupo b5ebe26f), para iPhone e Android. Na faixa da semana (abas Treino e Agenda do aluno), uma marca por atividade embaixo do dia: a cor é o esporte e a forma é o estado (cheia = feito, anel = planejado, anel apagado = não feito, losango = extra, quadradinho = aula ou compromisso). No dia escolhido as marcas ficam brancas. Legenda embaixo com o que aparece na semana. Só código de tela, sem servidor novo. Testado na versão web (modo demonstração); falta conferir num celular.

**Sétima atualização remota da 1.3.0, publicada em 18/12/2026** (commit 9663dca, grupo 951d6428), para iPhone e Android, com o servidor 2.197.0 no ar. No atendimento, o balão mostra a mensagem que o cliente respondeu (tocar leva até a original) e dá para responder citando: arrastando a mensagem ou segurando o dedo nela. Vale para texto, foto, vídeo, documento e áudio em conversa de WhatsApp. Só código de tela, sem mudança nativa. Não foi testada em aparelho. Quem está na 1.2.0 não recebe.

**Oitava atualização remota da 1.3.0, publicada em 19/12/2026** (commit 251438b, grupo 2de35747), para iPhone e Android, com o servidor 2.197.3. A localização aparece no chat num cartão com **Abrir no mapa** (antes era balão vazio). Assumir uma conversa de quem já tem outro atendimento aberto leva até ele, ou explica quando não há atalho. Envio que falhou não aparece mais como entregue. Só código de tela. Testado na versão web com a API local; falta conferir num iPhone (principalmente o aviso depois do menu de ações).

## 1.3.1 (19/12/2026)

Mesma base de telas da oitava atualização, com a mudança nativa que faltava: o link do código do e-mail (`app.operax.digital/codigo/entrar`) passa a abrir o app (`associatedDomains` no iPhone, `intentFilters` no Android). O dono autorizou em 19/12/2026 o envio às duas lojas. **Enviada em 19/12/2026:** iPhone build 14 em análise na Apple (publica sozinha ao aprovar) e Android versionCode 14 enviado para produção na Google Play. O build 13 do iPhone falhou porque o App ID não tinha Associated Domains; o recurso foi ligado pela API e o perfil de provisionamento refeito. Daqui em diante, atualização remota precisa sair para os dois números: 1.3.1 (a `main`) e, enquanto houver gente nela, 1.3.0 (com `version` 1.3.0 no `app.json` só na hora de empacotar).

Atualização remota: gerar com `EXPO_NO_DOTENV=1` (o `.env` local aponta para outro servidor) e dentro de `eas env:exec production`, que traz o `EXPO_PUBLIC_META_APP_ID`. Conferir no pacote o endereço `https://api.operax.digital` antes de publicar.

**Atualização remota de 24/12/2026** para a 1.3.1 (grupo 36cba5c2) e a 1.3.0 (grupo 0f9d9928), iPhone e Android, commit 0f2160c, com o servidor 2.200.5 no ar (wiki nova do app). Equipe: barra de baixo escolhida pelos apps da empresa, com uma aba fixa por pessoa em Perfil → Barra de baixo, e toda aba do meio abrindo a tela dentro da barra; OS completa, check-ins de agregadores, aulas e presença, estoque com código de barras e contagem, resumo do dia, ficha do contato com nota, lembrete, agendamento, veículos e reenvio de contrato, e Cobrar pela conversa. Leitor de PDF no PDF.js 4.10.38 com conferência do pacote. Testado na versão web contra a API local (clínica demo, OS criada e gravada). A trava por digital ou rosto vai no pacote, mas só aparece na próxima versão de loja (o módulo nativo não existe na 1.3.0 nem na 1.3.1). Quem está na 1.2.0 não recebe.

## 1.3.2 (24/12/2026)

Trava por digital, rosto ou senha do celular (`expo-local-authentication`, Face ID com o texto nos três idiomas) e `allowBackup: false`, mais tudo da atualização remota de 24/12. O dono, sem internet, autorizou subir direto para produção. **Enviada em 24/12/2026:** iPhone build 15 em análise na Apple (publica sozinha ao aprovar) e Android versionCode 15 enviado para produção na Google Play. Prints novos (8 imagens) na App Store; no Google Play falta subir pelo Play Console (a chave de envio não tem permissão na página da loja). Não testada em aparelho antes do envio: conferir a trava num iPhone e num Android assim que as lojas liberarem.

**Atualização remota de 28/12/2026** para a 1.3.2 (grupo 57ecbf9e), a 1.3.1 (grupo 7fdbdddd) e a 1.3.0 (grupo ee55ae2e), iPhone e Android, commit 6ef3590, com o servidor 2.200.9 no ar. **Liberar hoje** nas telas de check-ins e aulas do trabalho, que gera o QR de um dia para quem vai usar o Mural do box (avisa quando não há internet). O orçamento mostra o que mudou. No atendimento, enquanto um anexo sobe aparece "Enviando o arquivo…", o botão de anexar fica travado, e o prazo do envio cresce com o tamanho do arquivo (áudio 60 s, até 8 MB 2 min, maior 15 min). O vídeo do iPhone não é mais recodificado para 720p antes de subir. Só código de tela, sem mudança nativa. Testes: tsc, eslint, jest (108 suítes, 672 testes) e wiki:mapa. Não foi testada em aparelho; o envio de vídeo grande do iPhone precisa ser conferido num celular.

**Segunda atualização remota de 28/12/2026** para a 1.3.2 (grupo 1b78d11d), a 1.3.1 (grupo f9054e67) e a 1.3.0 (grupo 2eff3376), iPhone e Android, commit b588825, junto do servidor 2.200.10. Orçamento do cliente: resposta registrada pela empresa não diz mais "Você aprovou" ("A empresa registrou a aprovação em…"), versão antiga sem resposta diz "Ficou sem resposta", e a troca entre peça e mão de obra aparece no idioma da pessoa (com servidor antigo, a frase do servidor). Atendimento: a mensagem que não saiu mostra o motivo embaixo do balão e **Reenviar** quando reenviar resolve (não em outra conversa do contato, cancelada, código de acesso, nem modelo para quem não envia modelo); cancelada diz "Envio cancelado"; excluída aparece marcada para quem vê todas as conversas. Avisos rápidos ficam na tela pelo tempo de leitura (erro pelo menos 4 s, teto 8 s). Instrutor só com `fitness:box_pass` chega ao **Liberar hoje** por **Mais → Check-ins de agregadores**. Só código de tela. Testado na versão web com a API simulada (prints em `operax/bancada/qa-evidence/mobile-pendencias/`); falta conferir num aparelho.

## O que entra

- Treino do plano para o Apple Watch e para o Amazfit. O Amazfit usa a conexão direta com a Zepp, que substituiu o Intervals.icu (confirmado pelo dono em 13/12/2026). Enquanto o servidor não tiver as chaves da Zepp, ele aparece como "Em breve".
- Relógio COROS: conecta e recebe corrida e bike. A tela mostra só os tipos que ele aceita. O Android 1.3.0 (13) já conecta, mas oferece todos os tipos; este ajuste vai na próxima atualização.
- Treino sem internet: as fichas dos próximos 14 dias ficam no celular e o resultado sobe quando a rede volta (`docs/offline.md`).
- Conquistas com comemoração em cartas, lista redesenhada e compartilhar em imagem.
- Execução do treino: um botão por vez (iniciar, concluir série, pular descanso, finalizar), descanso com contagem e a troca de exercício separada.
- Plano com pagamento pendente: Início e Treino dizem o motivo e levam às parcelas em aberto. Treino feito sem internet fica guardado enquanto o plano está bloqueado e sobe quando libera.
- Atendimento com as abas Minhas, Fila e Equipe e filtro por atendente, fila e não lidas (`docs/atendimento.md`).
- Código do e-mail: "Colar código" nas telas de código e o link `app.operax.digital/codigo/entrar` abrindo o app com o número preenchido. O link depende do `associatedDomains` (iPhone) e do `intentFilters` (Android) do `app.json`, e a 1.3.0 das duas lojas (iPhone build 12, Android 13) foi montada antes disso. O link só abre o app na versão seguinte, com número novo; atualização remota leva o resto. O `assetlinks.json` do Android está pronto e entra na próxima versão do site depois da 1.178.0.
- iPad, iPhone Duo e o botão "Continuar" antes da permissão, que já estavam na 1.2.0.

## Por que 1.3.0

Aprovada a 1.2.0, a Apple não aceita mais nenhum envio com esse número. O build 11, montado antes desta junção, é 1.2.0 e não serve para a próxima versão. Se a Apple **recusar** a 1.2.0, corrija a partir de `fix/ios-botao-continuar-permissoes`, sem misturar com esta branch.

## Passo a passo quando a Apple responder

1. Feito em 14/12/2026: a 1.2.0 foi aprovada e a 1.3.0 está na `main`.
2. Na `main` atualizada, rodar `npx tsc --noEmit`, `npx eslint src app` e `npx jest`.
3. Montar os dois: `eas build --platform ios --profile production` e `eas build --platform android --profile production`.
4. Enviar para teste: TestFlight no iPhone e teste interno no Android.
5. Testar em aparelho (lista abaixo).
6. Atualizar o Mapa do app na wiki do Operax (`claude/lia-mapa-de-telas` tem o mapa e o `npm run wiki:mapa`) e os guias de treino e conquistas.
7. Novas capturas da tela de treino e de conquistas para as lojas, texto de novidades em português, inglês e espanhol.
8. Com o ok do dono, enviar para análise nas duas lojas.

## Testar em aparelho (a versão web não prova)

- Apple Watch: iPhone com iOS 17 ou mais e relógio com watchOS 10 ou mais. O treino tem de aparecer no app Exercício.
- Amazfit: conectar e enviar um treino pela conexão direta com a Zepp, com um relógio de verdade.
- Link do código: pedir o código, abrir o e-mail e tocar em **Copiar código**. Com a tela do código aberta, o número entra nela; sem ela, aparece "Seu código". Testar com o app fechado e em segundo plano.
- Modo avião de verdade: abrir a ficha, fazer o treino, fechar o app, voltar a rede e conferir que subiu uma vez só.
- Tela bloqueada no meio do descanso: o tempo precisa estar certo ao voltar.
- Som da comemoração e voz das séries com o telefone no silencioso.
- Compartilhar a conquista no Instagram e no WhatsApp.

## Já conferido (13/12/2026)

App web com a API local: treino do começo ao fim, sair e continuar, salvar, dois treinos no mesmo dia, comemoração e lista de conquistas, treino inteiro sem rede com reenvio. Telas em 390 e 320 de largura sem sobra. `code-review high` na junção: oito pontos, todos corrigidos e cobertos pelo teste de tela ou unitário (499 testes).

## Prints das lojas (pedido do dono, 23/12/2026)

Ao publicar esta versão, trocar os prints do Google Play e da App Store e acrescentar os das telas novas: a primeira tela com **Minha empresa usa o Operax** e **Sou aluno, paciente ou cliente**, **Resumo do dia**, **Ordens de serviço** com a assinatura do cliente, **Check-ins de agregadores**, **Aulas e presença**, **Estoque** com leitura de código e **Cobrar** na conversa. Os prints de hoje ainda mostram **Sou da equipe** e **Sou cliente**.

## Atualização remota assinada (desligada: exige plano pago da Expo)

Em 24/12/2026 a publicação assinada foi recusada pela Expo: "EAS Update code signing requires a subscription to the EAS Production or Enterprise plan", e a conta `operaxdigitals-team` não tem plano. Por isso `codeSigningCertificate` e `codeSigningMetadata` saíram do `app.json` antes de qualquer build de loja: com o certificado no app e sem poder assinar, o aparelho recusaria toda atualização remota.

Para ligar depois de assinar o plano Production: devolver ao `app.json`, em `updates`, `"codeSigningCertificate": "./certs/certificate.pem"` e `"codeSigningMetadata": { "keyid": "main", "alg": "rsa-v1_5-sha256" }`, gerar a versão de loja e publicar sempre com `--private-key-path ~/.config/operax-mobile/codesigning/private-key.pem`. O certificado (`certs/certificate.pem`, 10 anos, gerado em 23/12/2026) e a chave privada (na máquina do dono, fora do repositório; guardar cópia no cofre de senhas) continuam prontos.
