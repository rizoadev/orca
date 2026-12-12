import { describe, expect, it } from 'vitest'
import { parseDistillResult } from './voice-distill-parse'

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
