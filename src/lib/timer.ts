export type Timer =
  | { status: 'running'; startedAt: number; deadline: number }
  | { status: 'paused'; startedAt: number; remaining: number; pausedAt?: number }
  | { status: 'finished'; startedAt: number; finishedAt: number };

export function expireTimer(timer: Timer, now: number): Timer {
  if (timer.status !== 'running' || now < timer.deadline) return timer;
  return { status: 'finished', startedAt: timer.startedAt, finishedAt: timer.deadline };
}

export function timerRemaining(timer: Timer | undefined, duration: number, now: number): number {
  if (!timer) return duration;
  if (timer.status === 'running') return Math.max(0, timer.deadline - now);
  return timer.status === 'paused' ? timer.remaining : 0;
}

export function reachedTimerReminder(timer: Timer | undefined, lead: number, now: number): boolean {
  return !!timer && timer.status !== 'finished' && timerRemaining(timer, 0, now) <= lead;
}

export function changeTimer(
  timer: Timer | undefined,
  action: 'play' | 'pause' | 'reset' | 'complete',
  duration: number,
  now: number,
): Timer | undefined {
  const current = timer && expireTimer(timer, now);
  if (action === 'play' && (!current || current.status === 'paused')) {
    return {
      status: 'running',
      startedAt: current?.startedAt ?? now,
      deadline: now + timerRemaining(current, duration, now),
    };
  }
  if (action === 'pause' && current?.status === 'running') {
    return { status: 'paused', startedAt: current.startedAt, remaining: current.deadline - now, pausedAt: now };
  }
  if (action === 'reset' && current?.status === 'paused') return undefined;
  if (action === 'complete' && current && current.status !== 'finished') {
    return { status: 'finished', startedAt: current.startedAt, finishedAt: Math.max(now, current.startedAt) };
  }
  return current;
}

export function isSavedTimer(value: unknown): value is Timer {
  if (!value || typeof value !== 'object') return false;
  const { status, startedAt, deadline, remaining, pausedAt, finishedAt } = value as Record<string, unknown>;
  const isTime = (n: unknown): n is number => typeof n === 'number' && n >= 0 && n <= 8.64e15;
  if (!isTime(startedAt)) return false;
  if (status === 'running') return isTime(deadline) && deadline > startedAt;
  if (status === 'paused') return isTime(remaining) && remaining > 0 && (pausedAt === undefined || isTime(pausedAt));
  return status === 'finished' && isTime(finishedAt) && finishedAt >= startedAt;
}
