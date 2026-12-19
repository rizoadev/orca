import { readdir, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

/**
 * The manager bot's guardrails (its SOUL.md), so voice distill enforces the same rules as the bot.
 * Resolved by bot.json name (default "Saarah"); never throws; null when unavailable.
 */
export async function readVoiceGuardrails(): Promise<string | null> {
  const root = process.env.VOICE_GUARDRAIL_BOT_DIR ?? join(homedir(), '.orca', 'bots')
  const wanted = process.env.VOICE_GUARDRAIL_BOT_NAME || 'Saarah'
  let folders: string[]
  try {
    folders = await readdir(root)
  } catch {
    return null
  }
  for (const folder of folders) {
    let botJson: string
    try {
      botJson = await readFile(join(root, folder, 'bot.json'), 'utf8')
    } catch {
      continue
    }
    let name: unknown
    try {
      name = JSON.parse(botJson).name
    } catch {
      continue
    }
    if (name !== wanted) {
      continue
    }
    try {
      return await readFile(join(root, folder, 'SOUL.md'), 'utf8')
    } catch {
      return null
    }
  }
  return null
}
