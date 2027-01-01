import { ui, type Lang } from '../lib/i18n';
import { changeTimer, expireTimer, isSavedTimer, reachedTimerReminder, timerRemaining, type Timer } from '../lib/timer';

const stepSelector = '.checklist > li > input[type="checkbox"]:not(:disabled)';
type Reminder = { at: number; kind: 'range' } | { at: number; kind: 'prep'; message: string };
const icons = {
  play: 'M8 5v14l11-7z',
  pause: 'M9 5v14m6-14v14',
  reset: [
    'M3.84033 8.20357C4.59119 6.58966 5.80376 5.23464 7.32472 4.30986C8.84568 3.38509 10.6067 2.9321 12.3851 3.00818C14.1635 3.08426 15.8794 3.68599 17.3158 4.73728C18.7523 5.78856 19.8447 7.24219 20.455 8.91434C21.0652 10.5865 21.166 12.402 20.7444 14.1314C20.3228 15.8608 19.3979 17.4264 18.0866 18.6301C16.7753 19.8338 15.1365 20.6217 13.3774 20.894C11.6183 21.1663 9.81798 20.9109 8.20406 20.1601',
    'M3 3V9H9',
  ],
};

function button(text: string, icon?: keyof typeof icons) {
  const el = document.createElement('button');
  el.type = 'button';
  if (!icon) {
    el.textContent = text;
    return el;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const paths = icon === 'reset' ? icons.reset : [icons[icon]];
  for (const d of paths) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  el.append(svg);
  el.className = 'timer-icon';
  el.setAttribute('aria-label', text);
  el.title = text;
  return el;
}

function countdown(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(seconds % 60)}`
    : `${pad(minutes)}:${pad(seconds % 60)}`;
}

function createAlarm() {
  let audio: AudioContext | undefined;
  let playing: OscillatorNode | undefined;

  function unlock() {
    if (!window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state !== 'running') {
        void audio.resume().catch((error) => console.warn('Could not enable the recipe timer alarm', error));
      }
    } catch (error) {
      console.warn('Could not enable the recipe timer alarm', error);
    }
  }

  function ring(onEnd: () => void): boolean {
    if (playing) return true;
    if (audio?.state !== 'running') return false;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = 'triangle';
    tone.connect(volume).connect(audio.destination);
    const now = audio.currentTime;
    volume.gain.value = 0;
    for (let group = 0; group < 5; group++) {
      for (let beep = 0; beep < 3; beep++) {
        const at = now + group * 2 + beep * 0.22;
        tone.frequency.setValueAtTime(beep === 2 ? 1100 : 880, at);
        volume.gain.setValueAtTime(0, at);
        volume.gain.linearRampToValueAtTime(0.35, at + 0.01);
        volume.gain.setValueAtTime(0.35, at + 0.12);
        volume.gain.linearRampToValueAtTime(0, at + 0.17);
      }
    }
    playing = tone;
    tone.addEventListener('ended', () => {
      tone.disconnect();
      volume.disconnect();
      if (playing !== tone) return;
      playing = undefined;
      onEnd();
    }, { once: true });
    tone.start(now);
    tone.stop(now + 9);
    return true;
  }

  function stop() {
    playing?.stop();
    playing = undefined;
  }

  return { unlock, ring, stop };
}

export function initRecipeTimers(lang: Lang, save: () => void) {
  const labels = ui[lang].timer;
  const clock = new Intl.DateTimeFormat(lang, { timeStyle: 'short' });
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeStyle: 'short' });
  const alarm = createAlarm();
  const states: Record<string, Timer> = {};
  const views = new Map<string, ReturnType<typeof createView>>();
  const reminded = new Set<string>();
  const alarmOwners = new Set<string>();
  let interval: number | undefined;

  function timestamp(value: number) {
    return new Date(value).toDateString() === new Date().toDateString() ? clock.format(value) : date.format(value);
  }

  function createView(box: HTMLInputElement, duration: number, reminder?: Reminder) {
    const id = box.id;
    const min = reminder?.kind === 'range' ? reminder.at : duration;
    const unit = duration % 3_600_000 === 0 && min % 3_600_000 === 0 ? 'hour'
      : duration % 60_000 === 0 && min % 60_000 === 0 ? 'minute' : 'second';
    const unitMs = unit === 'hour' ? 3_600_000 : unit === 'minute' ? 60_000 : 1000;
    const amount = min === duration ? duration / unitMs : `${min / unitMs}–${duration / unitMs}`;
    const startLabel = labels.start(amount, unit);
    const panel = document.createElement('div');
    panel.className = 'recipe-timer';
    const display = document.createElement('span');
    display.className = 'timer-countdown';
    display.setAttribute('role', 'timer');
    display.setAttribute('aria-label', labels.label);
    const status = document.createElement('p');
    status.className = 'timer-status';
    status.setAttribute('role', 'status');
    status.tabIndex = -1;
    const statusText = document.createElement('span');
    const pausedText = document.createElement('span');
    pausedText.className = 'timer-paused-time';
    status.append(statusText, pausedText);
    const toggle = button(startLabel, 'play');
    toggle.classList.add('timer-toggle');
    const pauseIcon = toggle.querySelector('path')!.cloneNode() as SVGPathElement;
    pauseIcon.setAttribute('d', icons.pause);
    toggle.querySelector('svg')!.append(pauseIcon);
    const startText = document.createElement('span');
    startText.textContent = startLabel;
    toggle.append(startText);
    const reset = button(labels.reset, 'reset');
    reset.classList.add('timer-reset');
    const silence = button(labels.silence);
    const actions = document.createElement('div');
    actions.className = 'timer-actions';
    actions.append(toggle, reset, silence);
    reset.hidden = true;
    silence.hidden = true;
    let soundUnavailable = false;

    panel.append(display, actions, status);
    const renderCountdown = (now: number) => {
      const timer = states[id];
      const text = countdown(timer?.status === 'finished' ? duration : timerRemaining(timer, duration, now));
      if (display.textContent !== text) display.textContent = text;
    };

    function render() {
      const timer = states[id];
      const state = timer?.status;
      panel.dataset.status = state ?? 'idle';
      display.hidden = !timer;
      const focused = document.activeElement;
      toggle.hidden = state === 'finished';
      toggle.disabled = reminder?.kind === 'range' && !timer && box.checked;
      startText.hidden = !!timer;
      const actionLabel = state === 'running' ? labels.pause : state === 'paused' ? labels.resume : startLabel;
      toggle.setAttribute('aria-label', actionLabel);
      toggle.title = actionLabel;
      reset.hidden = state !== 'running' && state !== 'paused';
      reset.disabled = state !== 'paused';
      if (focused === toggle && toggle.hidden) (silence.hidden ? status : silence).focus();
      if (focused === reset && reset.disabled) toggle.focus();
      const text = [
        state && state !== 'finished' && reminded.has(id) && reminder &&
          (reminder.kind === 'range' ? labels.checkNow : reminder.message || labels.prepareNow),
        timer && `${labels.started}: ${timestamp(timer.startedAt)}`,
        state === 'finished' && `${labels.finished}: ${timestamp(timer.finishedAt)}`,
        soundUnavailable && labels.soundUnavailable,
      ].filter(Boolean).join(state === 'finished' ? '\n' : ' · ');
      if (statusText.textContent !== text) statusText.textContent = text;
      status.classList.toggle('timer-status-empty', !timer);
      pausedText.hidden = state !== 'running' && state !== 'paused';
      pausedText.setAttribute('aria-hidden', String(state !== 'paused'));
      const pausedAt = state === 'paused' ? timer.pausedAt : timer?.startedAt;
      const pause = pausedAt === undefined ? labels.paused : `${labels.paused}: ${timestamp(pausedAt)}`;
      if (pausedText.textContent !== pause) pausedText.textContent = pause;
      renderCountdown(Date.now());
    }

    toggle.addEventListener('click', () => act(id, states[id]?.status === 'running' ? 'pause' : 'play'));
    reset.addEventListener('click', () => act(id, 'reset'));
    silence.addEventListener('click', stopAlarm);
    return {
      panel,
      duration,
      reminder,
      box,
      render,
      renderCountdown,
      alarmResult(audible: boolean) {
        soundUnavailable = !audible;
        silence.hidden = !audible;
      },
      clearAlarm() {
        soundUnavailable = false;
      },
      hideSilence() {
        if (document.activeElement === silence) status.focus();
        silence.hidden = true;
      },
    };
  }

  for (const box of document.querySelectorAll<HTMLInputElement>(stepSelector)) {
    const step = box.parentElement!;
    const seconds = Number(step.dataset.recipeTimer);
    if (seconds > 0) {
      const at = Number(step.dataset.recipeTimerEarly) * 1000;
      const prep = step.dataset.recipeTimerPrep;
      const reminder: Reminder | undefined = at > 0
        ? prep === undefined ? { at, kind: 'range' } : { at, kind: 'prep', message: prep }
        : undefined;
      const view = createView(box, seconds * 1000, reminder);
      step.append(view.panel);
      views.set(box.id, view);
    }
  }

  function hideSilenceButtons() {
    alarmOwners.clear();
    for (const view of views.values()) view.hideSilence();
  }

  function ringAlarm(id: string) {
    if (alarmOwners.has(id)) alarm.stop();
    const audible = alarm.ring(hideSilenceButtons);
    if (audible) alarmOwners.add(id);
    views.get(id)!.alarmResult(audible);
  }

  function stopAlarm() {
    alarm.stop();
    hideSilenceButtons();
  }

  function syncSchedule() {
    const running = Object.values(states).some((timer) => timer.status === 'running');
    if (running && interval === undefined) interval = window.setInterval(() => tick(true), 250);
    if (!running && interval !== undefined) {
      window.clearInterval(interval);
      interval = undefined;
    }
  }

  function tick(ring: boolean, now = Date.now()) {
    let changed = false;
    for (const [id, timer] of Object.entries(states)) {
      if (timer.status !== 'running') continue;
      const view = views.get(id)!;
      const current = expireTimer(timer, now);
      if (current === timer) {
        if (view.reminder && !reminded.has(id) && reachedTimerReminder(timer, view.duration - view.reminder.at, now)) {
          reminded.add(id);
          if (ring) ringAlarm(id);
          view.render();
        } else view.renderCountdown(now);
        continue;
      }
      states[id] = current;
      if (ring) ringAlarm(id);
      else view.clearAlarm();
      view.render();
      changed = true;
    }
    if (changed) save();
    syncSchedule();
  }

  function act(id: string, action: 'play' | 'pause' | 'reset') {
    const view = views.get(id)!;
    if (action === 'play') alarm.unlock();
    const now = Date.now();
    tick(true, now);
    const current = states[id];
    const next = changeTimer(current, action, view.duration, now);
    if (next === current) return false;
    if (next) states[id] = next;
    else {
      delete states[id];
      reminded.delete(id);
      clearTimerAlarm(id);
    }
    view.render();
    save();
    syncSchedule();
    return true;
  }

  function clear() {
    stopAlarm();
    reminded.clear();
    for (const id of Object.keys(states)) delete states[id];
    for (const view of views.values()) view.clearAlarm();
  }

  function clearTimerAlarm(id: string) {
    const view = views.get(id)!;
    if (alarmOwners.delete(id) && !alarmOwners.size) stopAlarm();
    view.hideSilence();
    view.clearAlarm();
  }

  if (views.size > 0) {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) tick(false);
    });
    window.addEventListener('pagehide', stopAlarm);
  }

  return {
    snapshot() {
      return { ...states };
    },
    restore(saved: Record<string, unknown> | undefined) {
      clear();
      const now = Date.now();
      let expired = false;
      for (const [id, view] of views) {
        const timer = saved?.[id];
        if (isSavedTimer(timer)) {
          states[id] = view.reminder?.kind === 'range' && view.box.checked
            ? changeTimer(timer, 'complete', view.duration, now)!
            : expireTimer(timer, now);
          expired ||= states[id] !== timer;
          if (view.reminder && reachedTimerReminder(states[id], view.duration - view.reminder.at, now)) reminded.add(id);
        }
        view.render();
      }
      if (expired) save();
      syncSchedule();
    },
    reset() {
      clear();
      for (const view of views.values()) view.render();
      syncSchedule();
    },
    checked(box: HTMLInputElement) {
      if (!box.matches(stepSelector) || !views.size) return false;
      const view = views.get(box.id);
      if (view?.reminder?.kind === 'range') {
        const current = states[box.id];
        if (box.checked && current && current.status !== 'finished') {
          states[box.id] = changeTimer(current, 'complete', view.duration, Date.now())!;
          clearTimerAlarm(box.id);
          syncSchedule();
        }
        view.render();
      }
      if (!box.checked) return false;
      const method = box.closest('.method > .prose');
      if (!method) return false;
      const steps = [...method.querySelectorAll<HTMLInputElement>(stepSelector)];
      const next = steps[steps.indexOf(box) + 1];
      return !!next && !next.checked && views.has(next.id) && !states[next.id] && act(next.id, 'play');
    },
  };
}
