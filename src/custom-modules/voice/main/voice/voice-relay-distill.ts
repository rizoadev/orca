import { readGeminiApiKey } from './gemini-api-key-store'
import { readVoiceGuardrails } from './voice-guardrails'
import { buildDistillPrompt, DISTILL_MODEL, parseDistillResult } from './voice-distill-parse'
import type { VoiceDistillArgs, VoiceDistillResult } from '../../../../shared/voice-call-types'

const DISTILL_URL = `https://generativelanguage.googleapis.com/v1beta/models/${DISTILL_MODEL}:generateContent`

function skipped(reason: string): VoiceDistillResult {
  console.warn(`[voice-relay] distill skipped: ${reason}`)
  return { skipped: true, reason }
}

/**
 * Quiet distill relay. After a voice turn, ask a text-only Gemini model (REST
 * generateContent, same stored key as the Live client) to distill the user's actionable
 * instruction. Every non-actionable or failed path resolves to `{ skipped: true }` — the
 * relay never submits raw text and never throws into the caller.
 */
export async function distillVoiceRelay(args: VoiceDistillArgs): Promise<VoiceDistillResult> {
  const userUtterance = String(args?.userUtterance ?? '').trim()
  if (!userUtterance) {
    return { skipped: true }
  }
  const agentReply = String(args?.agentReply ?? '').trim()
  if (!agentReply) {
    return skipped('no agent response yet')
  }

  const guardrails = await readVoiceGuardrails()

  let apiKey: string
  try {
    apiKey = readGeminiApiKey()
  } catch {
    return skipped('Gemini API key unavailable')
  }

  let response: Response
  try {
    response = await fetch(DISTILL_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: buildDistillPrompt(userUtterance, agentReply, guardrails) }]
          }
        ],
        generationConfig: { temperature: 0, maxOutputTokens: 300 }
      }),
      signal: AbortSignal.timeout(25_000)
    })
  } catch (error) {
    return skipped(error instanceof Error ? `request failed: ${error.message}` : 'request failed')
  }

  try {
    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 180)
      await response.body?.cancel().catch(() => undefined)
      return skipped(`Gemini HTTP ${response.status}${detail ? `: ${detail}` : ''}`)
    }
    const raw = await readDistillText(response)
    if (!raw.trim()) {
      return skipped('parse failed: empty Gemini response')
    }
    const result = parseDistillResult(raw)
    return result.skipped &&
      raw
        .trim()
        .split(/\r?\n/)[0]
        ?.replace(/[^A-Za-z]/g, '')
        .toUpperCase() !== 'SKIP'
      ? skipped('parse failed: no instruction')
      : result
  } catch (error) {
    return skipped(
      error instanceof Error
        ? `invalid Gemini response: ${error.message}`
        : 'invalid Gemini response'
    )
  }
}

/** Read the first candidate's text from a generateContent response body, cast-free. */
async function readDistillText(response: Response): Promise<string> {
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null
  const body: unknown = await response.json()
  if (!isRecord(body) || !Array.isArray(body.candidates)) {
    return ''
  }
  const first = body.candidates[0]
  if (!isRecord(first) || !isRecord(first.content) || !Array.isArray(first.content.parts)) {
    return ''
  }
  return first.content.parts
    .filter((part) => isRecord(part))
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('')
}
