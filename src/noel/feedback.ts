export const reduced = matchMedia("(prefers-reduced-motion: reduce)");
export const light =
  (navigator.hardwareConcurrency || 8) <= 4 ||
  ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
export const feedback = { sound: false, haptic: true };
export function pulse(duration = 8) {
  if (
    feedback.haptic &&
    !reduced.matches &&
    navigator.vibrate &&
    document.visibilityState === "visible"
  )
    navigator.vibrate(duration);
}

let audio: AudioContext | undefined;
export function unlockSound() {
  if (!feedback.sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(() => {});
  } catch {
    feedback.sound = false;
  }
}
// Two soft, filtered bursts of noise: paper brushing paper, then settling.
export function rustle() {
  if (!feedback.sound || !audio) return;
  const ctx = audio;
  const t = ctx.currentTime;
  const noise = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * 0.46),
    ctx.sampleRate,
  );
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(),
    tone = ctx.createBiquadFilter(),
    volume = ctx.createGain();
  tone.type = "bandpass";
  tone.Q.value = 0.85;
  tone.frequency.setValueAtTime(900, t);
  tone.frequency.exponentialRampToValueAtTime(3700, t + 0.09);
  tone.frequency.exponentialRampToValueAtTime(620, t + 0.39);
  for (const [offset, gain] of [
    [0, 0],
    [0.05, 0.08],
    [0.17, 0.012],
    [0.25, 0.04],
    [0.43, 0],
  ])
    volume.gain.linearRampToValueAtTime(gain, t + offset);
  src.buffer = noise;
  src.connect(tone).connect(volume).connect(ctx.destination);
  src.start(t);
}

type Sensor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<string>;
};
export async function allowTilt() {
  const sensor = window.DeviceOrientationEvent as Sensor | undefined;
  if (!sensor || reduced.matches || !window.isSecureContext) return false;
  try {
    return (
      !sensor.requestPermission ||
      (await sensor.requestPermission()) === "granted"
    );
  } catch {
    return false;
  }
}
