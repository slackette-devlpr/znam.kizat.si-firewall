let audioContext;
let audioUnavailable = false;
let soundsEnabled;
const SOUNDS_ENABLED_KEY = 'znam_sounds_enabled';

const SOUND_CUES = {
  click: [
    { frequency: 180, endFrequency: 82, duration: 0.11, volume: 0.024, type: 'triangle' },
    { frequency: 680, endFrequency: 260, duration: 0.035, volume: 0.007, type: 'triangle' },
  ],
  slider: [{ frequency: 260, endFrequency: 170, duration: 0.04, volume: 0.012, type: 'triangle' }],
  flip: [{ frequency: 340, endFrequency: 210, duration: 0.075, volume: 0.014, type: 'triangle' }],
  next: [
    { frequency: 620, duration: 0.07, volume: 0.016 },
    { frequency: 830, delay: 0.045, duration: 0.09, volume: 0.012 },
  ],
  success: [
    { frequency: 520, delay: 0.56, duration: 0.11, volume: 0.014 },
    { frequency: 660, delay: 0.67, duration: 0.12, volume: 0.012 },
    { frequency: 790, delay: 0.78, duration: 0.16, volume: 0.01 },
  ],
};

export function readUiSoundsEnabled() {
  if (soundsEnabled !== undefined) return soundsEnabled;

  try {
    soundsEnabled = localStorage.getItem(SOUNDS_ENABLED_KEY) !== 'false';
  } catch {
    soundsEnabled = true;
  }
  return soundsEnabled;
}

export function setUiSoundsEnabled(enabled) {
  soundsEnabled = enabled;
  try {
    localStorage.setItem(SOUNDS_ENABLED_KEY, String(enabled));
  } catch {
    // Keep the setting for this session if storage is unavailable.
  }
}

function getAudioContext() {
  if (audioUnavailable || typeof window === 'undefined') return null;

  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    audioUnavailable = true;
    return null;
  }

  if (!audioContext) {
    try {
      audioContext = new AudioContextConstructor();
    } catch (error) {
      audioUnavailable = true;
      console.warn('Interface sounds are unavailable.', error);
      return null;
    }
  }

  return audioContext;
}

function playTone(context, cue) {
  const startAt = context.currentTime + (cue.delay || 0);
  const endAt = startAt + cue.duration;
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = cue.type || 'sine';
  oscillator.frequency.setValueAtTime(cue.frequency, startAt);
  if (cue.endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(cue.endFrequency, endAt);
  }

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(cue.volume, startAt + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(endAt);
}

export function playUiSound(name) {
  if (!readUiSoundsEnabled()) return;

  const context = getAudioContext();
  const cues = SOUND_CUES[name];
  if (!context || !cues) return;

  const play = () => cues.forEach((cue) => playTone(context, cue));
  if (context.state === 'suspended') {
    context.resume().then(play).catch((error) => {
      console.warn('Could not start interface sounds.', error);
    });
  } else {
    play();
  }
}
