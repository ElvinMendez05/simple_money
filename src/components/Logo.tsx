export function Logo({
  inverted,
  compact,
}: {
  inverted?: boolean
  compact?: boolean
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <rect
          width="32"
          height="32"
          rx="10"
          fill={inverted ? '#ffffff' : '#063d2e'}
        />
        <circle cx="16" cy="17.5" r="6" fill="#f5b53d" />
        <path d="M4 20.5 C 10 17.5, 22 23, 28 19.5 V 28 H 4 Z" fill="#0a7a5a" />
        <path d="M4 23.5 C 11 21.5, 21 25.5, 28 23 V 28 H 4 Z" fill="#075e45" />
      </svg>
      {compact ? null : (
        <span
          className={
            'display whitespace-nowrap text-[19px] font-bold sm:text-[21px] ' +
            (inverted ? 'text-white' : 'text-ink')
          }
        >
          Simple Money
        </span>
      )}
    </span>
  )
}
