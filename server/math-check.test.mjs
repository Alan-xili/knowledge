import assert from 'node:assert/strict'
import test from 'node:test'
import { checkArithmetic } from './math-check.mjs'

test('independently checks supported arithmetic and flags unsupported exercises', () => {
  assert.equal(checkArithmetic('计算：-9 × 8？', '-72'), 'verified')
  assert.equal(checkArithmetic('4 ÷ 6', '2/3'), 'verified')
  assert.equal(checkArithmetic('4 + 2', '7'), 'mismatch')
  assert.equal(checkArithmetic('1/0', '0'), 'mismatch')
  assert.equal(checkArithmetic('求 x² 的导数', '2x'), 'review')
})
