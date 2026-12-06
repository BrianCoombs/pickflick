// Walks candidate ids in order, loading each title (a few at a time) and
// keeping those that pass, until `size` are kept, the candidates run out or
// the deadline passes. A title that fails to load is skipped. `checked` is
// how many candidates were looked at (ids past it never were); `exhausted`
// means every candidate was checked.
export async function screenTitles<T>({
  ids,
  load,
  keep,
  size,
  deadline,
  concurrency = 8
}: {
  ids: number[]
  load: (id: number) => Promise<T>
  keep: (title: T) => boolean
  size: number
  deadline: number
  concurrency?: number
}): Promise<{ ids: number[]; checked: number; exhausted: boolean }> {
  const kept: number[] = []
  let next = 0
  while (kept.length < size && next < ids.length && Date.now() < deadline) {
    const batch = ids.slice(next, next + concurrency)
    next += batch.length
    const titles = await Promise.all(
      batch.map(id =>
        load(id).then(
          title => ({ id, title }),
          error => {
            console.error(`Couldn't load title ${id}:`, error)
            return null
          }
        )
      )
    )
    for (const result of titles) {
      if (result && kept.length < size && keep(result.title)) {
        kept.push(result.id)
      }
    }
  }
  return { ids: kept, checked: next, exhausted: next >= ids.length }
}
