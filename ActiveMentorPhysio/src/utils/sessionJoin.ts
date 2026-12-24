const JOINABLE_STATUSES = new Set(['pending', 'active']);
const DEFAULT_DURATION_MIN = 30;

export function canJoinMeeting(session: {
  meetingUrl?: string;
  status?: string;
  endedAt?: string | Date | null;
  scheduledStart?: string | Date | null;
  duration?: number | null;
} | null | undefined, now = Date.now()) {
  if (!session?.meetingUrl) return false;
  if (!JOINABLE_STATUSES.has(session.status || '')) return false;
  if (session.endedAt) return false;
  if (!session.scheduledStart) return false;
  const start = new Date(session.scheduledStart).getTime();
  if (Number.isNaN(start)) return false;
  const duration = Number(session.duration) > 0 ? Number(session.duration) : DEFAULT_DURATION_MIN;
  return now >= start && now < start + duration * 60 * 1000;
}
