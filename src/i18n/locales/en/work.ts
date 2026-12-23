import type { Shape } from '../../shape';
import type pt from '../pt/work';

const work: Shape<typeof pt> = {
  day: { today: 'Today', yesterday: 'Yesterday', tomorrow: 'Tomorrow' },
  checkins: {
    title: 'Aggregator check-ins',
    hint: 'Who came in through TotalPass or Wellhub',
    empty: 'No check-ins on this day.',
    status: { pending: 'Waiting', validated: 'Validated', refused: 'Refused', expired: 'Expired', resolved: 'Resolved' },
    retry: 'Try again now',
    resolve: 'Mark as resolved',
    resolveTitle: 'Mark as resolved?',
    resolveBody: 'Use it when the front desk already handled the entry another way. The check-in leaves the pending list.',
    attempts_one: '{{count}} attempt',
    attempts_other: '{{count}} attempts',
    started: 'Arrived at {{time}}',
    noName: 'Unnamed person',
    openContact: 'Open profile',
    failed: 'Could not finish. Try again.',
  },
  classes: {
    title: 'Classes and attendance',
    hint: 'Today\'s classes, attendance and the class workout',
    empty: 'No classes on this day.',
    spots: '{{occupied}} of {{capacity}} spots',
    booked_one: '{{count}} booked',
    booked_other: '{{count}} booked',
    with: 'with {{name}}',
    noBookings: 'Nobody booked this class.',
    present: 'Present',
    absent: 'Absent',
    status: { confirmed: 'Confirmed', waitlisted: 'Waitlisted', offered: 'Spot offered', cancelled: 'Cancelled', late_cancelled: 'Late cancellation', present: 'Present', absent: 'Absent', expired: 'Expired' },
    workout: 'Class workout',
    noWorkout: 'This class has no workout linked.',
    attendanceFailed: 'Could not save. Attendance counts from the start of the class, and absence after it ends.',
  },
};

export default work;
