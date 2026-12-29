// A crochet chart in the round: 6 increases per round, "x" single crochet and "v" increase.
export function ChartMotif({ rounds, className }: { rounds: number; className?: string }) {
  const size = rounds * 28 + 24
  return (
    <svg
      className={className}
      viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle r="4" />
      {Array.from({ length: rounds }, (_, r) =>
        Array.from({ length: (r + 1) * 6 }, (_, i) => (
          <path
            key={`${r}-${i}`}
            d={i % (r + 1) === 0 ? 'M-4 -4L0 4L4 -4' : 'M-3 -3L3 3M3 -3L-3 3'}
            transform={`rotate(${(i * 360) / ((r + 1) * 6)}) translate(0 ${-(r + 1) * 14})`}
          />
        )),
      )}
    </svg>
  )
}
