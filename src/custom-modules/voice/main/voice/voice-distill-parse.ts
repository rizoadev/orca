import type { VoiceDistillResult } from '../../../../shared/voice-call-types'

/**
 * Cheapest text-only Gemini model that can still read a short conversational exchange and
 * decide "actionable vs SKIP". Override with GEMINI_DISTILL_MODEL (documented in
 * docs/VOICE-MODULE.md). Chosen to be cheap + fast; the call runs once per user turn.
 */
export const DISTILL_MODEL = process.env.GEMINI_DISTILL_MODEL || 'gemini-2.5-flash'

/**
 * Prompt handed to the text-only distiller. The reply is a single instruction line or the
 * exact sentinel `SKIP`; `parseDistillResult` is what turns that reply into a relay outcome.
 */
export function buildDistillPrompt(userUtterance: string, agentReply: string): string {
  const user = userUtterance.trim() || '(empty)'
  const agent = agentReply.trim() || '(empty)'
  return [
    'You quietly distill spoken voice exchanges into work for a coding agent.',
    'Given the USER utterance and the ASSISTANT reply, decide whether the USER expressed an',
    'actionable request or instruction that a coding agent should execute.',
    'Rules:',
    '- If actionable: reply with ONLY the distilled instruction, one concise line, in the',
    "  user's language, no preamble, no quotes, no markers.",
    '- If nothing is actionable (small talk, a question to the assistant, or the assistant',
    '  merely summarising work already done): reply exactly SKIP.',
    '',
    `USER: ${user}`,
    `ASSISTANT: ${agent}`,
    '',
    'Instruction (or SKIP):'
  ].join('\n')
}

/**
 * Parse a text-only distiller's raw reply into a relay outcome. Pure (no I/O), so it is the
 * invariant the relay depends on: covered by an invariant test. The relay only ever submits
 * what this returns, so a regression here would silently leak a raw chat prompt.
 *
 * Contract: an actionable exchange yields the single distilled instruction; the `SKIP`
 * sentinel (case-insensitive, punctuation-tolerant), empty input, or an unparseable reply is
 * a skip — never raw text.
 */
export function parseDistillResult(raw: string | null | undefined): VoiceDistillResult {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) {
    return { skipped: true }
  }
  // Non-empty lines. The distilled instruction is the model's final line; any lead-in
  // preamble ("The instruction is:") is dropped.
  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  const first = lines.at(0) ?? ''
  // The SKIP sentinel, tolerant of case and surrounding punctuation/quotes.
  if (first.replace(/[^A-Za-z]/g, '').toUpperCase() === 'SKIP') {
    return { skipped: true }
  }
  const instruction = stripSurroundingQuotes(lines.at(-1) ?? '')
  if (!instruction) {
    return { skipped: true }
  }
  return { submit: instruction, skipped: false }
}

function stripSurroundingQuotes(value: string): string {
  let text = value.trim()
  const pairs: Record<string, string> = { '"': '"', "'": "'", '“': '”', '‘': '’' }
  for (;;) {
    const open = text.at(0)
    const close = text.at(-1)
    if (open !== undefined && close !== undefined && pairs[open] === close && text.length >= 2) {
      text = text.slice(1, -1).trim()
      continue
    }
    break
  }
  return text
}
