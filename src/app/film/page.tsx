import { Film } from '@/components/film/Film'
import { SITE } from '@content/site'
import { pageMetadata } from '../seo'

export const metadata = pageMetadata({
  title: SITE.film.title.ko,
  description: 'DX→AX 필름. 부팅, SCENE 01–10, 엔딩.',
  path: '/film',
})

// /film = the autoplay portfolio "film" (DX→AX narrative). Reached from the
// landing's "Projects Portfolio" action; hands back to the landing when it ends.
export default function FilmPage() {
  return <Film />
}
