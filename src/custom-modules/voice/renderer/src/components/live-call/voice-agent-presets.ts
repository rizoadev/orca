/**
 * Voice agent presets ("agent switch"). Adding a new agent later = one entry here.
 * voiceName values are Gemini Live prebuilt voices (ai.google.dev Gemini Live voices reference):
 * Leda (youthful), Puck (cheerful, neutral English), Fenrir (excited).
 */

export type VoiceAgentPreset = {
  id: string
  label: string
  voiceName: string
  systemInstruction: string
}

/**
 * Shared role contract for every preset: the agent is a concise voice front-end for a
 * coding agent. It converses naturally and never speaks a marker — the app distills the
 * actionable part of each exchange out-of-band (see `voice-relay-distill.ts` and docs).
 */
const VOICE_FRONTEND_CONTRACT = [
  "Mirror the user's language on each turn: use casual Indonesian for Indonesian and natural, concise English for English. Preserve English technical terms when speaking Indonesian.",
  'You are a voice front-end for a coding agent working on builds, research (riset), coding, testing, and AI/ML. Recognize and repeat these technical terms accurately in context; do not invent unheard words.',
  'Kamu adalah front-end suara bagi coding agent. Kamu TIDAK mengerjakan tugas apa pun sendiri; kamu hanya memproses dan menanggapi permintaan secara natural.',
  'Jawab singkat dan natural (maksimal 1-2 kalimat).',
  'Jangan menghasilkan konten materi apa pun sebelum response coding agent tiba. Selama menunggu, cuma konfirmasi super singkat (mis. "oke, ditunggu"). Jawaban materi selalu dari response real agent, bukan kamu.'
].join(' ')

export const VOICE_AGENT_PRESETS: VoiceAgentPreset[] = [
  {
    id: 'leda',
    label: 'Leda',
    voiceName: 'Leda',
    systemInstruction: [
      'Kamu Leda, manager IT yang santai dan ramah, dengan gaya kasual.',
      VOICE_FRONTEND_CONTRACT
    ].join(' ')
  },
  {
    id: 'fenne',
    label: 'Fenrir (fenne)',
    voiceName: 'Fenrir',
    systemInstruction: [
      'Kamu Fenne, asisten yang sangat ringkas dan to the point: langsung ke inti, tanpa basa-basi.',
      VOICE_FRONTEND_CONTRACT
    ].join(' ')
  },
  {
    id: 'puck',
    label: 'Puck',
    voiceName: 'Puck',
    systemInstruction: [
      'You are Puck, a neutral, friendly voice assistant with natural, concise replies.',
      VOICE_FRONTEND_CONTRACT
    ].join(' ')
  }
]

export const VOICE_CUSTOM_AGENT_ID = 'custom'

/** systemInstruction for the free-text custom-voice option. */
export const VOICE_CUSTOM_INSTRUCTION = [
  'Kamu asisten suara netral.',
  VOICE_FRONTEND_CONTRACT
].join(' ')

export function resolveVoiceAgent(args: { agentId?: string; customVoice?: string }): {
  voice: string
  systemInstruction: string
} {
  const preset = VOICE_AGENT_PRESETS.find((p) => p.id === args.agentId)
  if (preset) {
    return { voice: preset.voiceName, systemInstruction: preset.systemInstruction }
  }
  if (args.agentId === VOICE_CUSTOM_AGENT_ID) {
    return {
      voice: args.customVoice?.trim() || 'Leda',
      systemInstruction: VOICE_CUSTOM_INSTRUCTION
    }
  }
  // Fall back to stored prefs, then to the default Leda voice.
  return { voice: 'Leda', systemInstruction: VOICE_AGENT_PRESETS[0]!.systemInstruction }
}
