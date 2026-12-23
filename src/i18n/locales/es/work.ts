import type { Shape } from '../../shape';
import type pt from '../pt/work';

const work: Shape<typeof pt> = {
  day: { today: 'Hoy', yesterday: 'Ayer', tomorrow: 'Mañana' },
  checkins: {
    title: 'Check-ins de agregadores',
    hint: 'Quién entró por TotalPass o Wellhub',
    empty: 'Ningún check-in en este día.',
    status: { pending: 'Esperando', validated: 'Validado', refused: 'Rechazado', expired: 'Vencido', resolved: 'Resuelto' },
    retry: 'Intentar de nuevo ahora',
    resolve: 'Marcar como resuelto',
    resolveTitle: '¿Marcar como resuelto?',
    resolveBody: 'Úsalo cuando la recepción ya resolvió la entrada de otra forma. El check-in sale de la lista de pendientes.',
    attempts_one: '{{count}} intento',
    attempts_other: '{{count}} intentos',
    started: 'Llegó a las {{time}}',
    noName: 'Persona sin nombre',
    openContact: 'Abrir la ficha',
    failed: 'No se pudo completar. Inténtalo de nuevo.',
  },
  classes: {
    title: 'Clases y asistencia',
    hint: 'Clases del día, asistencia y entrenamiento del grupo',
    empty: 'Ninguna clase en este día.',
    spots: '{{occupied}} de {{capacity}} cupos',
    booked_one: '{{count}} inscrito',
    booked_other: '{{count}} inscritos',
    with: 'con {{name}}',
    noBookings: 'Nadie inscrito en esta clase.',
    present: 'Presente',
    absent: 'Faltó',
    status: { confirmed: 'Confirmado', waitlisted: 'En espera', offered: 'Cupo ofrecido', cancelled: 'Canceló', late_cancelled: 'Canceló a última hora', present: 'Presente', absent: 'Faltó', expired: 'Venció' },
    workout: 'Entrenamiento de la clase',
    noWorkout: 'Esta clase no tiene entrenamiento vinculado.',
    attendanceFailed: 'No se pudo guardar. La asistencia vale desde el inicio de la clase, y la falta después del final.',
  },
};

export default work;
