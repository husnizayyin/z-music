import type { CSSProperties } from "react";

interface VaporTextProps {
  text: string;
  className?: string;
  staggerMs?: number;
}

/**
 * Per-character Vapor-In animation faithfully matching husnizayn.com's hero text effect:
 * each character drifts horizontally (--vapor-x) and rises from blurred scale(1.32) into crisp focus.
 */
export function VaporText({
  text,
  className = "",
  staggerMs = 26,
}: VaporTextProps) {
  const words = text.split(" ");
  let charCounter = 0;

  return (
    <span className={className} aria-label={text}>
      {words.map((word, wIdx) => (
        <span
          key={`${word}-${wIdx}`}
          className="inline-block whitespace-nowrap"
        >
          {Array.from(word).map((ch, cIdx) => {
            const idx = charCounter++;
            const drift = ((idx % 5) - 2) * 0.04;
            return (
              <span
                key={`${ch}-${cIdx}`}
                aria-hidden="true"
                className="animate-vapor-in inline-block"
                style={
                  {
                    "--vapor-x": `${drift}em`,
                    animationDelay: `${idx * staggerMs}ms`,
                  } as CSSProperties
                }
              >
                {ch}
              </span>
            );
          })}
          {wIdx < words.length - 1 && (
            <span aria-hidden="true" className="inline-block w-[0.28em]">
              &nbsp;
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
