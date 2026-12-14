export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function splitBudget(budget: number, count: number): number[] {
  if (count <= 0) return []
  const total = roundMoney(budget)
  const spends: number[] = []
  let left = total
  for (let i = 0; i < count; i++) {
    const share = i === count - 1 ? left : roundMoney(total / count)
    const spend = roundMoney(Math.min(Math.max(share, 0), left))
    spends.push(spend)
    left = roundMoney(left - spend)
  }
  return spends
}
