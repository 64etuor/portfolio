import css from './travel.module.css'

const poem = `어느 골목 창틀에서 집어온 대못 하나
집에 가져다 컵에 기울여 꽂아놓았더니
뚝뚝 녹가루를 흘리고 있다

식당에서 먹다 버린 키조개 껍질
뭐라도 담겠다 싶어 가져왔는데
깊은 밤 쩌억쩌억 소리가 들려
집 안을 두리번거리다 안다
공기 중이라 조개의 몸이 갈라지는 것을

나를 털면 녹 한 줌 나올는지
나를 공기로 쪼개면 나는 쪼개지기나 할는지

녹가루를 받거나
갈라지는 소리를 이해하는 며칠을 보냈을 뿐인데

머리카락을 남기고 간 사람이 있는 것도 아닌데
이토록 마음이 어질어질한 것이 나로 인한 것인지

기어이는 숙제 같은 것이 있어 산다
끝나지 않은 나는 뒤척이면서 존재한다

옮겨놓은 것으로부터
나를 이토록 옮겨놓을 수 있다니
그러니 사는 것은 얼마나 남는 장사인가`

export function TravelPoem() {
  return (
    <article className={css.paper} lang="ko" aria-label="여행 · 이병률">
      <div className={css.painting} role="img" aria-label="옅은 청록과 남빛 사이로 녹빛이 번지고 가느다란 흰 틈이 흐르는 수채화" />
      <h2>여행</h2>
      <span>이병률</span>
      {poem.split('\n\n').map((stanza) => (
        <p key={stanza}>{stanza}</p>
      ))}
    </article>
  )
}
