// 교육용 공정 분포와 선후 관계가 있는 작업 일정. 실제 프로젝트의 실적값과 구분한다.
export function capability(step: number) {
  const mean = step === 0 ? 10.25 : 10
  const sigma = step === 2 ? 0.1 : 0.16
  const lower = 9.5,
    upper = 10.5
  return { mean, sigma, lower, upper, cpk: Math.min(upper - mean, mean - lower) / (3 * sigma) }
}

export function schedule(step: number) {
  const durations = [2, step === 0 ? 4 : 6, 2, 1]
  let start = 0
  return durations.map((duration, i) => {
    const task = { start, end: start + duration }
    start = step === 1 && i === 1 ? 6 : task.end
    return task
  })
}
