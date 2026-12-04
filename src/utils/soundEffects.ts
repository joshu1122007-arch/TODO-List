/**
 * Lightweight, non-intrusive Web Audio API sound effects for core task actions.
 * Synthesizes soft tones locally with zero external network dependencies.
 */

const SOUND_STORAGE_KEY = 'taskflow_sound_enabled_v1';

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) return null;

  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx();
  }

  if (sharedAudioContext.state === 'suspended') {
    void sharedAudioContext.resume().catch(() => {
      // Ignore autoplay restrictions
    });
  }

  return sharedAudioContext;
}

function playToneSequence(
  notes: { frequency: number; duration: number; delay: number; gain: number; type?: OscillatorType }[]
): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = note.type ?? 'sine';
      osc.frequency.setValueAtTime(note.frequency, now + note.delay);

      // Soft attack and exponential decay to avoid clicks
      gainNode.gain.setValueAtTime(0.0001, now + note.delay);
      gainNode.gain.linearRampToValueAtTime(note.gain, now + note.delay + 0.012);
      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.delay + note.duration
      );

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now + note.delay);
      osc.stop(now + note.delay + note.duration + 0.02);
    }
  } catch {
    // Gracefully ignore audio synthesis errors in restricted environments
  }
}

/**
 * Gentle upward two-note pluck when creating a task.
 */
export function playAddTaskSound(enabled: boolean): void {
  if (!enabled) return;
  playToneSequence([
    { frequency: 523.25, duration: 0.075, delay: 0, gain: 0.045, type: 'sine' },
    { frequency: 659.25, duration: 0.095, delay: 0.045, gain: 0.05, type: 'sine' },
  ]);
}

/**
 * Warm, rewarding chime when marking a task as completed,
 * or a subtle lower tap when unchecking.
 */
export function playToggleCompleteSound(
  enabled: boolean,
  completed: boolean
): void {
  if (!enabled) return;
  if (completed) {
    playToneSequence([
      { frequency: 587.33, duration: 0.08, delay: 0, gain: 0.05, type: 'sine' },
      { frequency: 880.0, duration: 0.14, delay: 0.055, gain: 0.055, type: 'sine' },
    ]);
  } else {
    playToneSequence([
      { frequency: 440.0, duration: 0.065, delay: 0, gain: 0.03, type: 'sine' },
    ]);
  }
}

/**
 * Quiet, brief descending tap when deleting or clearing tasks.
 */
export function playDeleteTaskSound(enabled: boolean): void {
  if (!enabled) return;
  playToneSequence([
    { frequency: 392.0, duration: 0.06, delay: 0, gain: 0.035, type: 'triangle' },
    { frequency: 293.66, duration: 0.085, delay: 0.04, gain: 0.03, type: 'triangle' },
  ]);
}

/**
 * Uplifting major-triad arpeggio played on High-priority completions or 100% progress.
 */
export function playCelebrationSound(enabled: boolean): void {
  if (!enabled) return;
  playToneSequence([
    { frequency: 523.25, duration: 0.1, delay: 0, gain: 0.045, type: 'sine' },
    { frequency: 659.25, duration: 0.1, delay: 0.055, gain: 0.048, type: 'sine' },
    { frequency: 783.99, duration: 0.12, delay: 0.11, gain: 0.05, type: 'sine' },
    { frequency: 1046.5, duration: 0.22, delay: 0.165, gain: 0.052, type: 'sine' },
  ]);
}

/**
 * Calm two-bell chime when a Pomodoro focus or break interval finishes.
 */
export function playFocusCompleteSound(enabled: boolean): void {
  if (!enabled) return;
  playToneSequence([
    { frequency: 659.25, duration: 0.18, delay: 0, gain: 0.045, type: 'sine' },
    { frequency: 987.77, duration: 0.28, delay: 0.14, gain: 0.045, type: 'sine' },
  ]);
}

/**
 * Loads persisted sound preference from localStorage (defaults to enabled).
 */
export function loadSoundEnabled(): boolean {
  try {
    const saved = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (saved === 'false') return false;
    if (saved === 'true') return true;
  } catch {
    // Ignore storage errors
  }
  return true;
}

/**
 * Persists sound preference to localStorage.
 */
export function saveSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}
