/** Tech stack — one quiet mono line, middot-separated. */
export function StackTags({ stack }: { stack: string[] }) {
  if (!stack?.length) return null
  return <p className="pj-stack">{stack.join(' · ')}</p>
}
