import { describe, expect, it } from 'vitest'
import { buildDistillPrompt, parseDistillResult } from './voice-distill-parse'

// Invariant: the host-chat relay only ever submits what parseDistillResult returns, so a
// regression that leaks raw text or fails to honour SKIP silently corrupts the chat prompts.
describe('parseDistillResult', () => {
  it('passes an actionable instruction through verbatim', () => {
    expect(parseDistillResult('Fix the login bug in auth.ts')).toEqual({
      submit: 'Fix the login bug in auth.ts',
      skipped: false
    })
  })

  it('treats the SKIP sentinel case-insensitively and punctuation-tolerant', () => {
    expect(parseDistillResult('SKIP')).toEqual({ skipped: true })
    expect(parseDistillResult('Skip.')).toEqual({ skipped: true })
    expect(parseDistillResult('“SKIP”')).toEqual({ skipped: true })
  })

  it('skips empty input', () => {
    expect(parseDistillResult('')).toEqual({ skipped: true })
    expect(parseDistillResult(null)).toEqual({ skipped: true })
  })

  it('drops a lead-in preamble and keeps only the instruction', () => {
    expect(parseDistillResult('The instruction is:\nFix the login bug in auth.ts')).toEqual({
      submit: 'Fix the login bug in auth.ts',
      skipped: false
    })
  })

  it('strips surrounding quotes from the distilled instruction', () => {
    expect(parseDistillResult('"Refactor the payment module"')).toEqual({
      submit: 'Refactor the payment module',
      skipped: false
    })
  })
})

// Invariant: guardrails are injected verbatim only when present, so the distill prompt enforces
// the manager bot's rules (and never advertises a GUARDRAILS section that does not exist).
describe('buildDistillPrompt guardrails', () => {
  it('injects guardrails when passed and omits the section otherwise', () => {
    const guardrails = 'Never touch production data. Always verify with a test run.'
    const withGuardrails = buildDistillPrompt('u', 'a', guardrails)
    expect(withGuardrails).toContain('GUARDRAILS')
    expect(withGuardrails).toContain(guardrails)
    expect(buildDistillPrompt('u', 'a')).not.toContain('GUARDRAILS')
  })
})
