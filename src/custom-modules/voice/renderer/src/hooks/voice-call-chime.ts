/**
 * Short synthesized chimes for the voice panel — no audio assets. A module-level context,
 * kept separate from the TTS playback context so a chime never disturbs a spoken reply.
 * Best-effort: if Web Audio is unavailable the chime is silently skipped.
 */
let chimeContext: AudioContext | null = null

function ensureContext(): AudioContext {
  if (!chimeContext || chimeContext.state === 'closed') {
    chimeContext = new AudioContext()
  }
  if (chimeContext.state === 'suspended') {
    void chimeContext.resume()
  }
  return chimeContext
}

function blip(startAt: number, frequency: number, duration: number): void {
  const ctx = ensureContext()
  const oscillator = ctx.createOscillator()
  const gain = ctx.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.value = frequency
  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.exponentialRampToValueAtTime(0.4, startAt + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration)
  oscillator.connect(gain)
  gain.connect(ctx.destination)
  oscillator.start(startAt)
  oscillator.stop(startAt + duration + 0.02)
}

/**
 * `start` — a single blip the moment a call is initiated ("I clicked, it's dialing").
 * `ready` — a two-note chime when the Live model is connected and listening ("AI is live").
 */
export function playCallChime(kind: 'start' | 'ready'): void {
  try {
    const ctx = ensureContext()
    if (kind === 'start') {
      blip(ctx.currentTime, 880, 0.12)
    } else {
      blip(ctx.currentTime, 660, 0.1)
      blip(ctx.currentTime + 0.14, 990, 0.16)
    }
  } catch {
    /* chime is best-effort; never block the call on it */
  }
}
