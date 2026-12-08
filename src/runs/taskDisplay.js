const timeFormat = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export const statusLabels = {
  pending: 'Pending', 'awaiting-qa': 'Awaiting QA', complete: 'Complete', hold: 'QA hold',
  open: 'Open', 'in-review': 'In review', approved: 'Approved', pass: 'Pass', fail: 'Fail',
};

export function taskName(kind) {
  switch (kind) {
    case 'fpa': return 'First-part inspection';
    case 'time-check': return 'Time check';
    case 'last-part': return 'Last-part inspection';
    default: return kind;
  }
}

export function timeOf(value) {
  return timeFormat.format(new Date(value));
}
