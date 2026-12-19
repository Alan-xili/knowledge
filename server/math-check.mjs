// Deliberately accept only a standalone, two-operand integer exercise.
export function checkArithmetic(question, answer) {
  const problem = /^(?:计算\s*[:：]?\s*)?(-?\d{1,8})\s*([+＋−\-×*÷/])\s*(-?\d{1,8})\s*(?:=\s*)?[?？。]?\s*$/u.exec(question.trim())
  const result = /^\s*(-?\d{1,16})(?:\s*\/\s*(-?\d{1,16}))?\s*[。.]?\s*$/u.exec(answer)
  if (!problem || !result) return 'review'
  const left = BigInt(problem[1])
  const right = BigInt(problem[3])
  const given = BigInt(result[1])
  const denominator = BigInt(result[2] ?? 1)
  if (!denominator) return 'mismatch'
  switch (problem[2]) {
    case '+': case '＋': return (left + right) * denominator === given ? 'verified' : 'mismatch'
    case '-': case '−': return (left - right) * denominator === given ? 'verified' : 'mismatch'
    case '*': case '×': return left * right * denominator === given ? 'verified' : 'mismatch'
    default: return right !== 0n && left * denominator === right * given ? 'verified' : 'mismatch'
  }
}
