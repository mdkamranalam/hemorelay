import { useEffect, useState } from "react";

interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  sublabel: string;
  footer: string;
  progress?: number;
  kind?: "bar" | "ecg";
  highlight?: boolean;
}

export default function MetricCard({
  title,
  value,
  unit,
  sublabel,
  footer,
  progress = 72,
  kind = "bar",
  highlight = false,
}: MetricCardProps) {
  const clamped = Math.max(4, Math.min(100, progress));
  const numericTarget = typeof value === "number" ? value : null;
  const [displayNum, setDisplayNum] = useState(numericTarget ?? 0);

  useEffect(() => {
    if (numericTarget === null) return;
    let rafId = 0;
    const duration = 450;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayNum(Math.round(numericTarget * eased));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [numericTarget]);

  const renderedValue = numericTarget !== null ? displayNum : value;

  return (
    <div className="bg-[#F7F5F2]/90 border border-[#EAE4DC] rounded-2xl p-5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card animate-phase-in">
      <div>
        <div className="text-sm font-medium text-ink-500">{title}</div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span
            className={`text-3xl font-light tracking-tight tabular-nums ${
              highlight ? "text-crimson-600" : "text-ink-900"
            }`}
          >
            {renderedValue}
          </span>
          {unit && <span className="text-sm font-normal text-ink-500">{unit}</span>}
        </div>
      </div>

      <div className="my-4">
        {kind === "ecg" ? (
          <svg viewBox="0 0 180 26" className="w-full h-6 overflow-visible" fill="none">
            <path
              d="M0 15 L36 15 L44 15 L49 9 L54 22 L60 3 L66 24 L71 15 L108 15 L114 10 L119 20 L124 4 L130 22 L135 15 L180 15"
              stroke="#E5DFD7"
              strokeWidth="1.3"
            />
            <path
              d="M0 15 L36 15 L44 15 L49 9 L54 22 L60 3 L66 24 L71 15 L108 15 L114 10 L119 20 L124 4 L130 22 L135 15 L180 15"
              stroke="#C21F24"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-ecg"
            />
          </svg>
        ) : (
          <div className="w-full h-[3px] rounded-full bg-[#E5DFD7] overflow-hidden">
            <div
              className="h-full rounded-full bg-crimson-600 transition-all duration-500"
              style={{ width: `${clamped}%` }}
            />
          </div>
        )}
      </div>

      <div>
        <div className="text-xs font-mono uppercase tracking-[0.12em] text-ink-400">
          {sublabel}
        </div>
        <div className="mt-1.5 text-sm text-ink-700 font-normal">{footer}</div>
      </div>
    </div>
  );
}
