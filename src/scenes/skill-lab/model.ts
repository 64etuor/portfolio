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

// 예약 요청을 순서대로 처리한다. 임의 단계로 바로 이동해도 같은 응답과 저장 결과를 쓴다.
export function bookingTrace(times: readonly string[]) {
  const bookings = new Set<string>()
  return times.map((time) => {
    const valid = /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    const status = !valid ? 422 : bookings.has(time) ? 409 : 201
    if (status === 201) bookings.add(time)
    return { time, status, count: bookings.size } as const
  })
}
