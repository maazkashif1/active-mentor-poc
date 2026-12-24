const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { canJoinMeeting } = require('./sessionJoin');

const start = new Date('2026-10-21T04:00:00.000Z'); // 09:00 Asia/Karachi

function session(overrides = {}) {
  return {
    meetingUrl: 'https://meet.google.com/abc',
    status: 'pending',
    scheduledStart: start,
    duration: 60,
    ...overrides,
  };
}

describe('canJoinMeeting', () => {
  it('blocks joining before the slot starts', () => {
    assert.equal(canJoinMeeting(session(), start.getTime() - 10 * 60 * 1000), false);
  });

  it('allows joining during a 9:00–10:00 slot', () => {
    assert.equal(canJoinMeeting(session({ status: 'active' }), start.getTime() + 20 * 60 * 1000), true);
  });

  it('blocks joining once the slot has ended', () => {
    assert.equal(canJoinMeeting(session({ status: 'active' }), start.getTime() + 60 * 60 * 1000), false);
  });

  it('uses a 30-minute slot end when that is the booked duration', () => {
    assert.equal(canJoinMeeting(session({ duration: 30, status: 'active' }), start.getTime() + 29 * 60 * 1000), true);
    assert.equal(canJoinMeeting(session({ duration: 30, status: 'active' }), start.getTime() + 30 * 60 * 1000), false);
  });

  it('blocks approved, summarised, and missed sessions', () => {
    for (const status of ['approved', 'summarised', 'missed']) {
      assert.equal(canJoinMeeting(session({ status }), start.getTime() + 20 * 60 * 1000), false);
    }
  });

  it('blocks a session the doctor has already ended, even inside the slot', () => {
    assert.equal(canJoinMeeting(session({
      status: 'active',
      endedAt: new Date(),
    }), start.getTime() + 20 * 60 * 1000), false);
  });

  it('blocks sessions with no Meet link', () => {
    assert.equal(canJoinMeeting(session({ meetingUrl: '' }), start.getTime()), false);
  });
});
