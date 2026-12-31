import { ui, type Lang } from '../lib/i18n';
import { changeTimer, expireTimer, isSavedTimer, timerRemaining, type Timer } from '../lib/timer';

const stepSelector = '.checklist > li > input[type="checkbox"]:not(:disabled)';

function button(text: string) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = text;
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
  let interval: number | undefined;

  function timestamp(value: number) {
    return new Date(value).toDateString() === new Date().toDateString() ? clock.format(value) : date.format(value);
  }

  function createView(box: HTMLInputElement, duration: number) {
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
    const toggle = button(labels.start);
    const reset = button(labels.reset);
    const silence = button(labels.silence);
    reset.hidden = true;
    silence.hidden = true;
    let soundUnavailable = false;

    panel.append(display, toggle, reset, silence, status);
    box.parentElement!.append(panel);
    const renderCountdown = (now: number) => {
      const text = countdown(timerRemaining(states[box.id], duration, now));
      if (display.textContent !== text) display.textContent = text;
    };

    function render() {
      const timer = states[box.id];
      const state = timer?.status;
      panel.dataset.status = state ?? 'idle';
      const focused = document.activeElement;
      toggle.hidden = state === 'finished';
      toggle.textContent = state === 'running' ? labels.pause : state === 'paused' ? labels.resume : labels.start;
      reset.hidden = state !== 'paused';
      if (focused === toggle && toggle.hidden) (silence.hidden ? status : silence).focus();
      if (focused === reset && reset.hidden) toggle.focus();
      const text = [
        timer && `${labels.started}: ${timestamp(timer.startedAt)}`,
        state === 'paused' && labels.paused,
        state === 'finished' && `${labels.finished}: ${timestamp(timer.finishedAt)}`,
        state === 'finished' && soundUnavailable && labels.soundUnavailable,
      ].filter(Boolean).join(' · ');
      if (status.textContent !== text) status.textContent = text;
      renderCountdown(Date.now());
    }

    toggle.addEventListener('click', () => act(box.id, states[box.id]?.status === 'running' ? 'pause' : 'play'));
    reset.addEventListener('click', () => act(box.id, 'reset'));
    silence.addEventListener('click', stopAlarm);
    return {
      duration,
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
    const seconds = Number(box.parentElement?.dataset.recipeTimer);
    if (seconds > 0) views.set(box.id, createView(box, seconds * 1000));
  }

  function hideSilenceButtons() {
    for (const view of views.values()) view.hideSilence();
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
        view.renderCountdown(now);
        continue;
      }
      states[id] = current;
      if (ring) view.alarmResult(alarm.ring(hideSilenceButtons));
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
    else delete states[id];
    view.render();
    save();
    syncSchedule();
    return true;
  }

  function clear() {
    stopAlarm();
    for (const id of Object.keys(states)) delete states[id];
    for (const view of views.values()) view.clearAlarm();
  }

  if (views.size > 0) {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) tick(false);
    });
    window.addEventListener('pagehide', stopAlarm);
  }

  return {
    states,
    restore(saved: Record<string, unknown> | undefined) {
      clear();
      const now = Date.now();
      let expired = false;
      for (const [id, view] of views) {
        const timer = saved?.[id];
        if (isSavedTimer(timer)) {
          states[id] = expireTimer(timer, now);
          expired ||= states[id] !== timer;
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
      if (!box.checked || !box.matches(stepSelector) || !views.size) return false;
      const method = box.closest('.method > .prose');
      if (!method) return false;
      const steps = [...method.querySelectorAll<HTMLInputElement>(stepSelector)];
      const next = steps[steps.indexOf(box) + 1];
      return !!next && !next.checked && views.has(next.id) && !states[next.id] && act(next.id, 'play');
    },
  };
}
