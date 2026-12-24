'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import AppShell from '../../../components/ui/AppShell';
import PageHeader from '../../../components/ui/PageHeader';
import GlassCard from '../../../components/ui/GlassCard';
import Avatar from '../../../components/ui/Avatar';
import StatusPill from '../../../components/ui/StatusPill';
import ErrorState from '../../../components/ui/ErrorState';
import { ChevronLeftIcon } from '../../../components/ui/Icons';
import { ProfileSkeleton } from '../../../components/ui/Skeletons';
import { api, getToken } from '../../../lib/api';

const SOAP_LABELS = [
  { key: 'S', label: 'Subjective', hint: 'Patient-reported symptoms, pain level, history…' },
  { key: 'O', label: 'Objective', hint: 'ROM measurements, strength tests, observations…' },
  { key: 'A', label: 'Assessment', hint: 'Clinical impression, diagnosis, contributing factors…' },
  { key: 'P', label: 'Plan', hint: 'Treatment plan, home program, follow-up timing…' },
];

const EXERCISES = [
  { id: 'hand_raise', label: 'Hand Raise', sub: 'Shoulder & elbow rehab', available: true },
  { id: 'shoulder_abduction', label: 'Shoulder Abduction', sub: 'Rotator cuff strengthening', available: false },
  { id: 'knee_extension', label: 'Knee Extension', sub: 'Quad & patella rehab', available: false },
  { id: 'ankle_dorsiflexion', label: 'Ankle Dorsiflexion', sub: 'Ankle & calf rehab', available: false },
  { id: 'wrist_rotation', label: 'Wrist Rotation', sub: 'Wrist & forearm rehab', available: false },
  { id: 'hip_flexion', label: 'Hip Flexion', sub: 'Hip & back rehab', available: false },
];

function parseSoap(raw) {
  if (!raw) return { S: '', O: '', A: '', P: '' };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && ('S' in parsed || 'O' in parsed)) return parsed;
  } catch {}
  return { S: raw, O: '', A: '', P: '' };
}

const FOLLOWUP_OPTIONS = [
  { label: '3 days', days: 3 },
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
];

export default function SessionPage() {
  const { id } = useParams();
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [soap, setSoap] = useState({ S: '', O: '', A: '', P: '' });
  const [targetReps, setTargetReps] = useState(10);
  const [notes, setNotes] = useState('');
  const [selectedExercise, setSelectedExercise] = useState('hand_raise');
  const [patientHistory, setPatientHistory] = useState([]);
  const [followUpDate, setFollowUpDate] = useState('');
  const [savingFollowUp, setSavingFollowUp] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [prescribing, setPrescribing] = useState(false);
  const [prescriptionId, setPrescriptionId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    api.get(`/api/sessions/${id}`)
      .then((d) => {
        const s = d.session ?? d;
        setSession(s);
        setSoap(parseSoap(s.approvedSummary || s.aiSummary));
        if (s.followUpDate) setFollowUpDate(s.followUpDate.split('T')[0]);
        const patientId = s.patientId?._id || s.patientId;
        if (patientId) {
          api.get(`/api/physiologist/patient-sessions/${patientId}`)
            .then(h => setPatientHistory(Array.isArray(h) ? h.filter(x => x._id !== id) : []))
            .catch(() => {});
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  async function approveSummary() {
    setSaving(true); setError(''); setSuccess('');
    try {
      const d = await api.patch(`/api/physiologist/sessions/${id}/approve`, {
        approvedSummary: JSON.stringify(soap),
      });
      setSession(d.session ?? d);
      setSuccess('Summary approved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveFollowUp(date) {
    setSavingFollowUp(true);
    try {
      await api.patch(`/api/physiologist/sessions/${id}/followup`, { followUpDate: date });
      setFollowUpDate(date);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingFollowUp(false);
    }
  }

  async function prescribeExercise() {
    if (!session?.patientId?._id && !session?.patientId) return;
    setPrescribing(true); setError(''); setSuccess('');
    try {
      const patientId = session.patientId._id || session.patientId;
      const prescription = await api.post('/api/prescriptions', {
        sessionId: id,
        patientId,
        exerciseId: selectedExercise,
        targetReps,
        notes,
      });
      setPrescriptionId(prescription._id);
      setSuccess('Exercise prescribed successfully! Patient will see it in the app.');
    } catch (err) {
      setError(err.message);
    } finally {
      setPrescribing(false);
    }
  }

  const backLink = (
    <Link href="/appointments" className="link-copper back-link">
      <ChevronLeftIcon size={16} />
      Appointments
    </Link>
  );

  if (loading || !session) return (
    <AppShell>
      {backLink}
      <PageHeader title="Session review" />
      <GlassCard className="rise">
        {loading ? <ProfileSkeleton /> : <ErrorState message={error} />}
      </GlassCard>
    </AppShell>
  );

  const isApproved = session.status === 'approved';
  const patientName = session.patientId?.name || 'Unknown';

  return (
    <AppShell>
      {backLink}
      <PageHeader title="Session review" subtitle={`${session.slotDate} at ${session.slotTime}`}>
        <StatusPill status={session.status} />
      </PageHeader>

      <div className="stack">
        {(session.patientId || session.meetingUrl) && (
          <GlassCard className="rise">
            <div className="profile-top">
              {session.patientId && (
                <div className="profile-id">
                  <Avatar name={patientName} size="lg" />
                  <div>
                    <h2>{patientName}</h2>
                    <p className="page-sub">Patient</p>
                  </div>
                </div>
              )}
              {session.meetingUrl && (
                <a
                  href={session.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-copper w-full sm:w-auto"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"/></svg>
                  Join Google Meet
                </a>
              )}
            </div>
            {session.patientId && (session.complaints || session.medicalHistory) && (
              <dl className="detail-notes">
                {session.complaints && (
                  <div>
                    <dt className="label-muted">Complaints</dt>
                    <dd>{session.complaints}</dd>
                  </div>
                )}
                {session.medicalHistory && (
                  <div>
                    <dt className="label-muted">Medical history</dt>
                    <dd>{session.medicalHistory}</dd>
                  </div>
                )}
              </dl>
            )}
          </GlassCard>
        )}

        <div className="detail-layout">
          <div className="stack">
            {session.transcriptText && (
              <GlassCard className="rise" style={{ animationDelay: '40ms' }}>
                <h2 className="card-title">Session transcript</h2>
                <p className="transcript">{session.transcriptText}</p>
              </GlassCard>
            )}

            <GlassCard className="rise" style={{ animationDelay: '80ms' }}>
              <div className="card-head">
                <h2 className="card-title">AI-generated summary (SOAP)</h2>
                {isApproved && <StatusPill status="approved" />}
              </div>
              <div className="stack">
                {SOAP_LABELS.map(({ key, label, hint }) => (
                  <div key={key}>
                    <label className="form-label" htmlFor={`soap-${key}`}>{label}</label>
                    <textarea
                      id={`soap-${key}`}
                      value={soap[key] || ''}
                      onChange={(e) => setSoap(prev => ({ ...prev, [key]: e.target.value }))}
                      placeholder={hint}
                      rows={3}
                      className="form-area is-short"
                    />
                  </div>
                ))}
                {!isApproved && (
                  <button
                    type="button"
                    onClick={approveSummary}
                    disabled={saving}
                    className="btn-copper w-full sm:w-auto sm:self-start"
                  >
                    {saving ? 'Saving…' : 'Approve summary'}
                  </button>
                )}
              </div>
            </GlassCard>

            <GlassCard className="rise" style={{ animationDelay: '120ms' }}>
              <h2 className="card-title">Prescribe exercise</h2>
              <div className="stack" style={{ marginTop: 16 }}>
                <div>
                  <p className="form-label" id="exercise-label">Select exercise</p>
                  <div className="exercise-grid" role="group" aria-labelledby="exercise-label">
                    {EXERCISES.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        className="exercise-pick"
                        disabled={!ex.available}
                        aria-pressed={selectedExercise === ex.id}
                        onClick={() => ex.available && setSelectedExercise(ex.id)}
                      >
                        <span>
                          <span className="session-title">{ex.label}</span>
                          <span className="exercise-sub">{ex.sub}</span>
                        </span>
                        {!ex.available && <span className="tab-count">Soon</span>}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="form-label" htmlFor="target-reps">Target reps</label>
                  <input
                    id="target-reps"
                    type="number"
                    min={1}
                    max={100}
                    value={targetReps}
                    onChange={(e) => setTargetReps(Number(e.target.value))}
                    className="form-field max-w-32"
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="patient-notes">Notes for patient</label>
                  <textarea
                    id="patient-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    placeholder="e.g. Only raise to elbow height. Stop if pain exceeds 3/10."
                    className="form-area is-short"
                  />
                </div>

                <div>
                  <button
                    type="button"
                    onClick={prescribeExercise}
                    disabled={prescribing || !isApproved}
                    className="btn-copper w-full sm:w-auto"
                    title={!isApproved ? 'Approve summary first' : undefined}
                  >
                    {prescribing ? 'Prescribing…' : 'Prescribe exercise'}
                  </button>
                  {!isApproved && (
                    <p className="form-hint">Approve the summary above before prescribing.</p>
                  )}
                </div>
              </div>
            </GlassCard>

            {error && (
              <div className="banner banner-rose" role="alert"><p>{error}</p></div>
            )}
            {success && (
              <div className="banner banner-sage" role="status">
                <p><strong>{success}</strong></p>
                {prescriptionId && (
                  <a href={`/results/${prescriptionId}`} className="link-copper">View exercise results →</a>
                )}
              </div>
            )}
          </div>

          <div className="stack">
            <GlassCard className="rise" style={{ animationDelay: '80ms' }}>
              <h2 className="card-title">Recommend follow-up</h2>
              <div className="chip-row" style={{ marginTop: 16 }} role="group" aria-label="Follow-up timing">
                {FOLLOWUP_OPTIONS.map(({ label, days }) => {
                  const d = new Date();
                  d.setDate(d.getDate() + days);
                  const dateStr = d.toISOString().split('T')[0];
                  const active = followUpDate === dateStr;
                  return (
                    <button
                      key={days}
                      type="button"
                      className="chip-pick"
                      aria-pressed={active}
                      onClick={() => saveFollowUp(active ? '' : dateStr)}
                      disabled={savingFollowUp}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <div style={{ marginTop: 14 }}>
                <label className="form-label" htmlFor="follow-up-date">Or pick a date</label>
                <input
                  id="follow-up-date"
                  type="date"
                  value={followUpDate}
                  onChange={e => saveFollowUp(e.target.value)}
                  className="form-field"
                />
              </div>
              {followUpDate && (
                <p className="form-hint">
                  Patient will be notified to book a follow-up by {new Date(followUpDate + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.
                </p>
              )}
            </GlassCard>

            {patientHistory.length > 0 && (
              <GlassCard className="rise" style={{ animationDelay: '120ms' }}>
                <h2 className="card-title">Previous sessions</h2>
                <p className="page-sub">{session.patientId?.name || 'This patient'}</p>
                {patientHistory.map(s => (
                  <a key={s._id} href={`/sessions/${s._id}`} className="session-row">
                    <span className="patient-meta">
                      <span className="session-title">{s.slotDate} at {s.slotTime}</span>
                      {s.complaints && <span className="session-sub">{s.complaints}</span>}
                    </span>
                    <StatusPill status={s.status} />
                  </a>
                ))}
              </GlassCard>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
