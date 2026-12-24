const User = require('../models/userModel');
const { slotToDate } = require('./timeService');

const JOINABLE_STATUSES = new Set(['pending', 'active']);
const DEFAULT_DURATION_MIN = 30;

function scheduledMs(session) {
  if (session?.scheduledStart) {
    const t = new Date(session.scheduledStart).getTime();
    if (!Number.isNaN(t)) return t;
  }
  return null;
}

function slotDurationMin(session) {
  const duration = Number(session?.duration);
  return duration > 0 ? duration : DEFAULT_DURATION_MIN;
}

function physioId(session) {
  return String(session?.physiologistId?._id || session?.physiologistId || '');
}

async function attachSlotWindow(sessions) {
  const list = (Array.isArray(sessions) ? sessions : [sessions]).filter(Boolean);
  if (!list.length) return sessions;

  for (const session of list) {
    if (!session.scheduledStart && session.slotDate && session.slotTime) {
      session.scheduledStart = slotToDate(session.slotDate, session.slotTime);
    }
  }

  const missing = list.filter(s => !(Number(s.duration) > 0));
  if (missing.length) {
    const ids = [...new Set(missing.map(physioId).filter(Boolean))];
    const physios = await User.find({ _id: { $in: ids } }).select('schedule.duration');
    const durations = Object.fromEntries(physios.map(p => [
      String(p._id),
      Number(p.schedule?.duration) > 0 ? Number(p.schedule.duration) : DEFAULT_DURATION_MIN,
    ]));
    for (const session of missing) {
      session.duration = durations[physioId(session)] || DEFAULT_DURATION_MIN;
    }
  }
  return sessions;
}

function canJoinMeeting(session, now = Date.now()) {
  if (!session?.meetingUrl) return false;
  if (!JOINABLE_STATUSES.has(session.status)) return false;
  if (session.endedAt) return false;
  const start = scheduledMs(session);
  if (start == null) return false;
  const end = start + slotDurationMin(session) * 60 * 1000;
  return now >= start && now < end;
}

module.exports = { canJoinMeeting, attachSlotWindow, slotDurationMin, DEFAULT_DURATION_MIN };
