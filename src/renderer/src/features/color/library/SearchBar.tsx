import { useId } from 'react'

interface SortOption {
  readonly value: string
  readonly label: string
}

interface SearchBarProps {
  readonly searchLabel: string
  readonly query: string
  readonly onQuery: (query: string) => void
  readonly sortLabel: string
  readonly sort: string
  readonly sorts: readonly SortOption[]
  readonly onSort: (sort: string) => void
  /** "33 palettes" */
  readonly count: string
}

/** Search and sort above a list, with the number of items shown. */
export function SearchBar({
  searchLabel,
  query,
  onQuery,
  sortLabel,
  sort,
  sorts,
  onSort,
  count,
}: SearchBarProps) {
  const searchId = useId()
  const sortId = useId()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1 basis-52">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 fill-none stroke-current stroke-2 opacity-55 [stroke-linecap:round]"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
        <label htmlFor={searchId} className="sr-only">
          {searchLabel}
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          placeholder={searchLabel}
          onChange={(e) => onQuery(e.target.value)}
          className="min-h-10 w-full rounded-full border border-line bg-paper-2 pr-3 pl-9 text-sm focus:border-ink"
        />
      </div>
      <label htmlFor={sortId} className="sr-only">
        {sortLabel}
      </label>
      <select
        id={sortId}
        value={sort}
        onChange={(e) => onSort(e.target.value)}
        className="min-h-10 rounded-full border border-line bg-paper-2 px-3.5 text-[13px] font-semibold focus:border-ink"
      >
        {sorts.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <output aria-live="polite" className="text-[13px] font-medium tabular-nums opacity-70">
        {count}
      </output>
    </div>
  )
}
