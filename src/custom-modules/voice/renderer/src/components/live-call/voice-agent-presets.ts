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
 * Processed-result relay contract: when the user's utterance contains an actionable
 * request, the agent's spoken reply must begin with this marker, followed by a single
 * concise action-oriented instruction (in the user's language) that the panel submits
 * to the host chat session. Without the marker (or with an empty tail) nothing is relayed.
 */
export const VOICE_RELAY_MARKER = 'RELAY'

const RELAY_CONTRACT = (languageNote: string): string =>
  [
    languageNote,
    'Kamu adalah front-end suara bagi coding agent. Kamu TIDAK mengerjakan tugas apa pun sendiri; kamu hanya memproses permintaan.',
    'Jawab singkat dan natural (maksimal 1-2 kalimat).',
    `Jika ucapan pengguna berisi request yang actionable (coding, bugfix, riset, dsb.), mulailah balasanmu dengan kata '${VOICE_RELAY_MARKER}' lalu sebutkan SATU instruksi singkat, padat, dan berorientasi aksi dalam bahasa pengguna, yang akan diteruskan apa adanya ke coding agent.`,
    `Jika tidak ada request actionable (small talk atau pertanyaan padamu), jawab santai dan JANGAN memulai dengan kata '${VOICE_RELAY_MARKER}'.`
  ].join(' ')

export const VOICE_AGENT_PRESETS: VoiceAgentPreset[] = [
  {
    id: 'leda',
    label: 'Leda',
    voiceName: 'Leda',
    systemInstruction: [
      'Kamu Leda, manager IT yang santai dan ramah, ngobrol dalam Bahasa Indonesia dengan gaya kasual.',
      RELAY_CONTRACT('Ngobrol dalam Bahasa Indonesia.')
    ].join(' ')
  },
  {
    id: 'fenne',
    label: 'Fenrir (fenne)',
    voiceName: 'Fenrir',
    systemInstruction: [
      'Kamu Fenne, asisten yang sangat ringkas dan to the point: langsung ke inti, tanpa basa-basi, dalam Bahasa Indonesia.',
      RELAY_CONTRACT('Ngobrol dalam Bahasa Indonesia dengan gaya singkat dan langsung.')
    ].join(' ')
  },
  {
    id: 'puck',
    label: 'Puck',
    voiceName: 'Puck',
    systemInstruction: [
      'You are Puck, a neutral, friendly voice assistant conversing in English.',
      RELAY_CONTRACT("Converse in English, matching the user's language for relayed instructions.")
    ].join(' ')
  }
]

export const VOICE_CUSTOM_AGENT_ID = 'custom'

/** systemInstruction for the free-text custom-voice option. */
export const VOICE_CUSTOM_INSTRUCTION = [
  'Kamu asisten suara netral.',
  RELAY_CONTRACT('Gunakan bahasa yang sama dengan pengguna.')
].join(' ')

/**
 * Extract the processed result from an agent's final transcript on turnComplete:
 * the text after the last RELAY marker. Null when the marker is absent or the tail
 * is empty (the agent flagged nothing actionable), in which case nothing is relayed.
 */
export function extractProcessedRelayText(agentText: string): string | null {
  const text = agentText.trim()
  if (!text) {
    return null
  }
  const re = new RegExp(`\\b${VOICE_RELAY_MARKER}\\b`, 'gi')
  let last: RegExpExecArray | null = null
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null) {
    last = match
  }
  if (!last) {
    return null
  }
  const tail = text
    .slice(last.index + VOICE_RELAY_MARKER.length)
    .replace(/^\s*[\p{P}\p{S}\p{Z}]+/u, '')
    .trim()
  return tail || null
}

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
