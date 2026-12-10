import type { Section } from '@content/projects/types'
import { InlineBody } from './inline'

/** Narrative sections — small heading + light-markdown body via <InlineBody>. */
export function Prose({ sections }: { sections: Section[] }) {
  return (
    <>
      {sections.map((s) => (
        <div className="pj-sub" key={`${s.heading}|${s.body.slice(0, 48)}`}>
          {s.heading ? <h3 className="pj-h3">{s.heading}</h3> : null}
          <InlineBody body={s.body} />
        </div>
      ))}
    </>
  )
}
