# Notas para a revisão das lojas

Cole o bloco em inglês no App Store Connect, em App Review Information › Notes. O bloco em português serve para o Play Console e para a equipe.

As duas contas de teste moram numa empresa só de revisão, com dados de exemplo e nenhum dado de cliente real. Como montar: `DOCUMENTS/system/business/empresa-castor-e-contas.md`, no repositório operax, seção "Conta de revisão da Apple". Senha nunca fica neste arquivo: ela vai direto no campo de senha do App Store Connect.

---

## English (App Store Connect)

```
Operax is a B2B app for companies that already use the Operax platform
(customer service, point of sale, scheduling and personal training).
There is no open sign-up: each company creates access for its team and
its clients. Both test accounts below belong to a review-only company
with sample data.

ACCOUNT 1 - TEAM MEMBER
1. Open the app and tap "I'm on the team".
2. Company code: [CÓDIGO DA EMPRESA DE REVISÃO]
3. Email and password: see the Sign-In Information fields.
4. Tabs: Attendance (conversations), Schedule, POS, Alerts, More.
   - Attendance: open a conversation and send a message.
   - POS: add a product (the camera reads barcodes; you can also
     type the product), then finish a sale.

ACCOUNT 2 - CLIENT (STUDENT)
1. Sign out (More > Profile > "Sign out of this account"), tap "I'm a client".
2. Choose "With password" and use:
   Email: [E-MAIL DO ALUNO DE REVISÃO]
   Password: [SENHA DO ALUNO DE REVISÃO]
3. Tabs: Home, Schedule, Training, Messages, Profile.

LOCATION IN THE BACKGROUND
Location is used only while the student records a workout that they
started themselves:
Training > Train now > Running > Start.
Recording continues with the screen locked until the student taps
Finish (or for at most 6 hours), so distance, pace and route stay
correct when the phone is in a pocket. Outside an active workout the
app does not track location, and it never requests "Always" access.

HEALTH (HEALTHKIT)
Profile > Devices & apps > iPhone Health (the iOS permission sheet opens). The app only READS workouts
from the last 30 days (type, duration, distance, calories, average
heart rate) to add them to the student's training history. It writes
nothing to Health. Data is not used for ads or sold.

OTHER PERMISSIONS
Camera: photos in chat and barcode reading at the POS.
Photos: attach images in chat; save a workout summary image when the
user asks. Microphone: voice messages in chat.
Notifications: new messages, queue, schedule and training alerts.
All are requested at the moment the feature is used.

NOTES
- Signing in on the phone ends the web session of the same account
  (one active session by design).
- Two-step verification is disabled for these review accounts.

Privacy policy (section 12 covers the app):
https://operax.digital/politica-de-privacidade
Data deletion: https://operax.digital/exclusao-de-dados
Support: https://operax.digital/contato - contato@operax.digital
```

---

## Português (Play Console e equipe)

```
O Operax é um app B2B para empresas que já usam a plataforma Operax
(atendimento, PDV, agenda e treino). Não há cadastro aberto: a empresa
cria o acesso da equipe e dos clientes. As duas contas de teste são de
uma empresa só de revisão, com dados de exemplo.

CONTA 1 - EQUIPE
1. Abrir o app e tocar em "Sou da equipe".
2. Código da empresa: [CÓDIGO DA EMPRESA DE REVISÃO]
3. E-mail e senha: [PREENCHER NO CONSOLE]
4. Abas: Atendimento, Agenda, PDV, Avisos, Mais.

CONTA 2 - CLIENTE (ALUNO)
1. Sair (Mais › Perfil › Sair) e tocar em "Sou cliente".
2. "Com senha": [E-MAIL DO ALUNO] / [SENHA DO ALUNO]
3. Abas: Início, Agenda, Treino, Conversas, Perfil.

LOCALIZAÇÃO EM SEGUNDO PLANO
Só enquanto o aluno grava um treino que ele mesmo iniciou:
Treino › Treinar agora › Corrida › Iniciar. Continua com a tela
apagada até ele tocar em Fim (no máximo 6 horas). Fora do treino o app
não acompanha a localização.

SAÚDE
Perfil › Dispositivos e apps. O app só LÊ os treinos dos últimos 30
dias do Apple Saúde ou do Health Connect. Não escreve nada.

Verificação em duas etapas desligada nas contas de revisão.

Privacidade: https://operax.digital/politica-de-privacidade
Exclusão de dados: https://operax.digital/exclusao-de-dados
Suporte: https://operax.digital/contato - contato@operax.digital
```

---

## Contato de revisão (App Store Connect)

| Campo | Valor |
|-------|-------|
| First name | Renan |
| Last name | Rodrigues Moraes |
| Phone | +55 11 95502-2990 |
| Email | contato@operax.digital |
