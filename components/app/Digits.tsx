/** A number whose digits roll to their new values. CSS only, so it costs nothing between changes. */
export function Digits({ text }: { text: string }) {
  const n = text.length;
  return (
    <span className="inline-flex items-baseline tabular-nums" role="text" aria-label={text}>
      {[...text].map((c, i) => (
        // Keyed from the right, so 99.99 → 100.00 adds a digit in front.
        <span key={n - i} aria-hidden className="relative inline-block h-[1.1em] overflow-clip leading-[1.1]">
          {/\d/.test(c) ? (
            <>
              <span className="invisible">0</span>
              <span
                className="absolute inset-x-0 top-0 flex flex-col text-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                style={{ transform: `translateY(${-1.1 * Number(c)}em)` }}
              >
                {Array.from({ length: 10 }, (_, d) => (
                  <span key={d} className="block h-[1.1em]">
                    {d}
                  </span>
                ))}
              </span>
            </>
          ) : (
            c
          )}
        </span>
      ))}
    </span>
  );
}
