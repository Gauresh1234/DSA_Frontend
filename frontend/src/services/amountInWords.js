/* "₹52 lakh 50 thousand" under the amount field, so a missing or extra zero is easy to spot. */
const UNITS = [
  [10000000, 'crore'],
  [100000, 'lakh'],
  [1000, 'thousand'],
]

export function formatAmountInWords(value) {
  let rest = Math.round(Number(value))
  if (!Number.isFinite(rest) || rest <= 0) return ''

  const parts = []
  for (const [size, name] of UNITS) {
    const count = Math.floor(rest / size)
    if (count) parts.push(`${count.toLocaleString('en-IN')} ${name}`)
    rest %= size
  }
  if (rest) parts.push(String(rest))

  return `₹${parts.join(' ')}`
}
