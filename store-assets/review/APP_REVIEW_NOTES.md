# Notas para a revisão das lojas

Cole o bloco em inglês no App Store Connect, em App Review Information › Notes. O bloco em português serve para o Play Console e para a equipe.

A conta de teste é o aluno "Apple Review" na empresa RRME (a da própria Operax), só com o Fitness, ficha de corrida diária e contrato de R$ 0. Detalhes: `DOCUMENTS/system/business/empresa-castor-e-contas.md`, no repositório operax, seção "Conta de revisão da Apple". Senha nunca fica neste arquivo: ela vai direto no campo de senha do App Store Connect.

---

## English (App Store Connect)

Em Sign-In Information: usuário `contato+apple-aluno@operax.digital` e a senha criada no convite.

```
Operax is a B2B app for companies that use the Operax platform. There is
no open sign-up: each company creates access for its team and its
clients. Most features for company staff (customer service, point of
sale) depend on apps each company hires, so the review account is a
client (student) of a training company, with a daily running plan.

NEW IN 1.3.0
- Apple Watch: in a running, cycling or rowing workout (Training > open the workout), the student can tap "Send to Apple Watch". It uses WorkoutKit to schedule that workout in the watch's Workout app, and iOS asks for permission first. It needs a paired Apple Watch (iOS 17 / watchOS 10 or later). There is no separate watchOS app.
- Once the student has connected iPhone Health, new workouts are also read when the app is opened.
- Workouts for the next 14 days are kept on the device so the student can train offline. Results are sent when the connection is back.

SIGN IN
1. Open the app and tap "I'm a client".
2. Choose "With password".
3. Email and password: see the Sign-In Information fields.
4. Tabs: Home, Schedule, Training, Messages, Profile.

LOCATION IN THE BACKGROUND
Location is used only while the student records a workout that they
started themselves:
Training > Train now > Running > Start.
Recording continues with the screen locked until the student taps
Finish (or for at most 6 hours), so distance, pace and route stay
correct when the phone is in a pocket. Outside an active workout the
app does not track location, and it never requests "Always" access.

HEALTH (HEALTHKIT)
Profile > Devices & apps > iPhone Health (the iOS permission sheet
opens). The app only READS workouts from the last 30 days (type,
duration, distance, calories, average heart rate) to add them to the
student's training history. It writes nothing to Health. Data is not
used for ads or sold.

OTHER PERMISSIONS
Camera: photos in chat and barcode reading at the point of sale.
Photos: attach images in chat; save a workout summary image when the
user asks. Microphone: voice messages in chat.
Notifications: messages, schedule and training alerts.
All are requested at the moment the feature is used.

Privacy policy (section 12 covers the app):
https://operax.digital/politica-de-privacidade
Data deletion: https://operax.digital/exclusao-de-dados
Support: https://operax.digital/contato - contato@operax.digital
```

---

## Português (Play Console e equipe)

```
Conta de teste: aluno "Apple Review" da RRME, só Fitness.

ENTRAR
1. Abrir o app e tocar em "Sou cliente".
2. "Com senha": contato+apple-aluno@operax.digital e a senha criada no
   convite.
3. Abas: Início, Agenda, Treino, Conversas, Perfil.

LOCALIZAÇÃO EM SEGUNDO PLANO
Só enquanto o aluno grava um treino que ele mesmo iniciou:
Treino › Treinar agora › Corrida › Iniciar. Continua com a tela
apagada até ele tocar em Fim (no máximo 6 horas). Fora do treino o app
não acompanha a localização.

SAÚDE
Perfil › Dispositivos e apps. O app só LÊ os treinos dos últimos 30
dias do Apple Saúde ou do Health Connect. Não escreve nada.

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
