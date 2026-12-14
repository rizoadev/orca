import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import {
  isVoiceThinkingLevel,
  type VoicePrefs,
  type VoiceThinkingLevel
} from '../../../../shared/voice-call-types'

const VOICE_PREFS_FILE = 'voice-prefs.json'
let cached: VoicePrefs | null = null

function getOrcaDir(): string {
  return join(homedir(), '.orca')
}

function getPrefsPath(): string {
  return join(getOrcaDir(), VOICE_PREFS_FILE)
}

function ensureOrcaDir(): void {
  const dir = getOrcaDir()
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
}

function clampSpeechRate(value: number): number {
  return Math.min(2, Math.max(0.5, value))
}

function sanitize(raw: unknown): VoicePrefs {
  if (typeof raw !== 'object' || raw === null) {
    return {}
  }
  const prefs: VoicePrefs = {}
  for (const [key, value] of Object.entries(raw)) {
    if (key === 'agentId' && typeof value === 'string' && value) {
      prefs.agentId = value
    } else if (key === 'customVoice' && typeof value === 'string' && value.trim()) {
      prefs.customVoice = value.trim()
    } else if (key === 'speechRate' && typeof value === 'number' && Number.isFinite(value)) {
      prefs.speechRate = clampSpeechRate(value)
    } else if (key === 'liveModel' && typeof value === 'string' && value.trim()) {
      prefs.liveModel = value.trim()
    } else if (key === 'liveThinkingLevel' && isVoiceThinkingLevel(value)) {
      prefs.liveThinkingLevel = value
    }
  }
  return prefs
}

export function getVoicePrefs(): VoicePrefs {
  if (cached !== null) {
    return cached
  }
  try {
    const raw = readFileSync(getPrefsPath(), 'utf8')
    cached = sanitize(JSON.parse(raw))
  } catch {
    cached = {}
  }
  return cached
}

export function saveVoicePrefs(prefs: VoicePrefs): void {
  const clean = sanitize(prefs)
  ensureOrcaDir()
  writeFileSync(getPrefsPath(), `${JSON.stringify(clean, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600
  })
  cached = clean
}

/**
 * Resolve the Gemini Live model for a new session: explicit call arg > saved pref.
 * When both are absent the client falls back to GEMINI_LIVE_MODEL env / default.
 */
export function resolveLiveModelId(modelArg?: string): string | undefined {
  const trimmed = modelArg?.trim()
  if (trimmed) {
    return trimmed
  }
  return getVoicePrefs().liveModel
}

/**
 * Resolve the Live thinking level: explicit call arg > saved pref.
 * When both are absent the client applies its LOW default for thinking-capable models.
 */
export function resolveLiveThinkingLevel(
  levelArg?: VoiceThinkingLevel
): VoiceThinkingLevel | undefined {
  if (levelArg && isVoiceThinkingLevel(levelArg)) {
    return levelArg
  }
  return getVoicePrefs().liveThinkingLevel
}

export function clearVoicePrefs(): void {
  cached = null
  rmSync(getPrefsPath(), { force: true })
}
