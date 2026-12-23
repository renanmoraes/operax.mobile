/** Textos em português (base) das telas de trabalho da equipe que vieram do site. As chaves valem para todos os idiomas. */
const work = {
  day: { today: 'Hoje', yesterday: 'Ontem', tomorrow: 'Amanhã' },
  checkins: {
    title: 'Check-ins de agregadores',
    hint: 'Quem entrou pela TotalPass ou pela Wellhub',
    empty: 'Nenhum check-in neste dia.',
    status: { pending: 'Aguardando', validated: 'Validado', refused: 'Recusado', expired: 'Expirado', resolved: 'Resolvido' },
    retry: 'Tentar de novo agora',
    resolve: 'Marcar como resolvido',
    resolveTitle: 'Marcar como resolvido?',
    resolveBody: 'Use quando a recepção já resolveu a entrada de outro jeito. O check-in sai da lista de pendências.',
    attempts_one: '{{count}} tentativa',
    attempts_other: '{{count}} tentativas',
    started: 'Chegou às {{time}}',
    noName: 'Pessoa sem nome',
    openContact: 'Abrir a ficha',
    failed: 'Não deu para concluir. Tente de novo.',
  },
  classes: {
    title: 'Aulas e presença',
    hint: 'Aulas do dia, presença e treino da turma',
    empty: 'Nenhuma aula neste dia.',
    spots: '{{occupied}} de {{capacity}} vagas',
    booked_one: '{{count}} inscrito',
    booked_other: '{{count}} inscritos',
    with: 'com {{name}}',
    noBookings: 'Ninguém inscrito nesta aula.',
    present: 'Presente',
    absent: 'Faltou',
    status: { confirmed: 'Confirmado', waitlisted: 'Na fila', offered: 'Vaga oferecida', cancelled: 'Cancelou', late_cancelled: 'Cancelou em cima da hora', present: 'Presente', absent: 'Faltou', expired: 'Expirou' },
    workout: 'Treino da aula',
    noWorkout: 'Esta aula não tem treino ligado.',
    attendanceFailed: 'Não deu para registrar. A presença vale a partir do início da aula, e a falta depois do fim.',
  },
};

export default work;
