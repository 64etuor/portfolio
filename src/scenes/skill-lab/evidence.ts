// 검증 표본과 순위·리텐션 집계. 화면의 강조 위치와 수치가 같은 자료를 사용한다.
import samples from './samples.json'

export const models = samples.results.map((result, i) => ({
  name: ['Decision Tree', 'Random Forest', 'XGBoost'][i],
  accuracy: samples.points.filter((p, j) => p[2] === Number(result.predicted[j])).length / samples.points.length,
  importance: result.importance,
  field: Array.from(result.field, (v) => parseInt(v, 16) / 15),
  predicted: result.predicted,
}))

export const cohorts = [
  [120, 85, 69, 53, 47, 40, 36, 32],
  [145, 111, 94, 81, 73, 65, 58],
  [150, 107, 82, 65, 56, 51],
  [135, 98, 79, 70, 62],
  [160, 123, 101, 93],
  [170, 134, 112],
  [155, 119],
  [190],
]
export function retention(row: number, week: number) {
  const counts = cohorts[row]
  return counts[week] / counts[0]
}

// 네 질의별로 정답 문서 한 건씩. 0은 검색 결과 10위 안에 없는 경우.
export const ranks = [
  [4, 0, 7, 2],
  [2, 4, 3, 1],
  [1, 2, 1, 1],
]
export function searchMetrics(stage: number) {
  const order = ranks[stage]
  return {
    recall: order.filter((r) => r > 0 && r <= 10).length / order.length,
    mrr: order.reduce((sum, r) => sum + (r ? 1 / r : 0), 0) / order.length,
  }
}
