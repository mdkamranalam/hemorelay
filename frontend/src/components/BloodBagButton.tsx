import { useId } from "react";
import { COMPONENT_SPECS } from "../constants/components";
import type { BloodGroup, ComponentCode } from "../types";

interface BloodBagButtonProps {
  component: ComponentCode;
  bloodGroup?: BloodGroup | string;
  active?: boolean;
  onClick?: () => void;
  onHover?: () => void;
  variant?: "hero" | "thumb" | "chip";
  badgeText?: string;
}

const BAG_BUBBLES = [
  { cx: 28, cy: 145, r: 2.3, dur: "3.8s", delay: "0s" },
  { cx: 44, cy: 155, r: 1.8, dur: "4.6s", delay: "-1.2s" },
  { cx: 78, cy: 150, r: 2.6, dur: "4.1s", delay: "-2.3s" },
  { cx: 96, cy: 140, r: 1.9, dur: "3.5s", delay: "-0.7s" },
  { cx: 60, cy: 160, r: 2.1, dur: "4.9s", delay: "-3.1s" },
  { cx: 34, cy: 132, r: 1.6, dur: "4.3s", delay: "-1.9s" },
  { cx: 88, cy: 158, r: 2.2, dur: "3.9s", delay: "-2.7s" },
];

export function BloodBagSvg({
  component,
  bloodGroup,
  className = "w-28 h-40",
  active = false,
  animateFlow = true,
}: {
  component: ComponentCode;
  bloodGroup?: string;
  className?: string;
  active?: boolean;
  animateFlow?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const spec = COMPONENT_SPECS[component] ?? COMPONENT_SPECS.PRBC_SAGM;
  const labelTitle = bloodGroup || spec.bagCode;

  return (
    <svg
      viewBox="0 0 130 194"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`fluid-${uid}`} x1="65" y1="54" x2="65" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={spec.fluidTop} />
          <stop offset="100%" stopColor={spec.fluidBottom} />
        </linearGradient>
        <linearGradient id={`cyl-${uid}`} x1="16" y1="0" x2="114" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.22" />
          <stop offset="18%" stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.02" />
          <stop offset="84%" stopColor="#000000" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.24" />
        </linearGradient>
        <linearGradient id={`pouch-${uid}`} x1="65" y1="34" x2="65" y2="174" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#EFECE7" stopOpacity="0.9" />
        </linearGradient>
        <clipPath id={`liquidClip-${uid}`}>
          <rect x="17" y="56" width="96" height="114" rx="18" />
        </clipPath>
      </defs>

      {/* Left clear port */}
      <rect x="37" y="13" width="11" height="24" rx="2" fill="#E8E4DE" />
      <rect x="35" y="10" width="15" height="6" rx="2" fill="#DFDAD2" />
      <rect x="39" y="16" width="3" height="18" rx="1.5" fill="#FFFFFF" fillOpacity="0.6" />

      {/* Right color-capped port */}
      <rect x="82" y="13" width="11" height="24" rx="2" fill="#E8E4DE" />
      <rect x="80" y="9" width="15" height="6.5" rx="2" fill={spec.capColor} />
      <rect x="84" y="16" width="3" height="18" rx="1.5" fill="#FFFFFF" fillOpacity="0.6" />

      {/* Translucent frosted PVC upper bag */}
      <rect
        x="15"
        y="34"
        width="100"
        height="138"
        rx="20"
        fill={`url(#pouch-${uid})`}
        stroke={active ? spec.capColor : "#E5DFD7"}
        strokeOpacity={active ? "0.45" : "0.9"}
        strokeWidth="1"
      />

      {/* Living Liquid Chamber with Flow Illusion */}
      <g clipPath={`url(#liquidClip-${uid})`}>
        {/* Base fluid */}
        <rect x="17" y="61" width="96" height="109" fill={`url(#fluid-${uid})`} />

        {/* Flowing back wave */}
        <path
          d="M-10 62 Q 18 56, 48 62 T 108 62 T 168 62 L 168 82 L -10 82 Z"
          fill={spec.fluidTop}
          fillOpacity="0.72"
          className={animateFlow ? "animate-liquid-wave-rev" : ""}
        />

        {/* Flowing front meniscus wave */}
        <path
          d="M-8 63 Q 24 69, 54 63 T 114 63 T 174 63 L 174 84 L -8 84 Z"
          fill={spec.fluidTop}
          className={animateFlow ? "animate-liquid-wave" : ""}
        />

        {/* Bright surface crest highlight */}
        <path
          d="M-8 63 Q 24 69, 54 63 T 114 63 T 174 63"
          stroke="#FFFFFF"
          strokeOpacity="0.34"
          strokeWidth="1.4"
          fill="none"
          className={animateFlow ? "animate-liquid-wave" : ""}
        />

        {/* Drifting rising cells / micro-bubbles inside the bottle */}
        {animateFlow &&
          BAG_BUBBLES.map((b, idx) => (
            <circle
              key={idx}
              cx={b.cx}
              cy={b.cy}
              r={b.r}
              fill="#FFFFFF"
              fillOpacity="0.35"
              style={{
                ["--bub-dur" as string]: b.dur,
                ["--bub-delay" as string]: b.delay,
              }}
              className="animate-bubble-rise"
            />
          ))}

        {/* 3D cylindrical edge shading */}
        <rect x="17" y="56" width="96" height="114" fill={`url(#cyl-${uid})`} />

        {/* Glossy left edge reflection */}
        <rect x="22" y="64" width="5.5" height="98" rx="2.75" fill="#FFFFFF" fillOpacity="0.22" />
      </g>

      {/* Subtle PVC shoulder seam */}
      <path d="M21 57 C 40 53, 90 53, 109 57" stroke="#E8E3DC" strokeWidth="1" />

      {/* Crisp centered white label */}
      <rect x="33" y="80" width="64" height="68" rx="7" fill="#FFFFFF" fillOpacity="0.97" />
      <text
        x="65"
        y="102"
        textAnchor="middle"
        fill="#1C1C1C"
        fontSize="17.5"
        fontWeight="700"
        letterSpacing="-0.4"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {labelTitle}
      </text>
      <text
        x="65"
        y="113.5"
        textAnchor="middle"
        fill="#4A4640"
        fontSize="7.5"
        fontWeight="600"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {spec.brandName}
      </text>
      <text
        x="65"
        y="122"
        textAnchor="middle"
        fill="#9B958D"
        fontSize="4.6"
        fontWeight="500"
        letterSpacing="0.5"
        fontFamily="JetBrains Mono, monospace"
      >
        {spec.volumeLabel}
      </text>

      {/* Tight barcode */}
      <g fill="#222222" opacity="0.88">
        <rect x="42" y="128" width="1.8" height="11" />
        <rect x="45.5" y="128" width="1" height="11" />
        <rect x="48" y="128" width="2.6" height="11" />
        <rect x="52" y="128" width="1.2" height="11" />
        <rect x="54.8" y="128" width="2" height="11" />
        <rect x="58.2" y="128" width="1" height="11" />
        <rect x="61" y="128" width="2.8" height="11" />
        <rect x="65.2" y="128" width="1.1" height="11" />
        <rect x="68" y="128" width="2" height="11" />
        <rect x="71.5" y="128" width="1" height="11" />
        <rect x="74" y="128" width="2.5" height="11" />
        <rect x="78" y="128" width="1.2" height="11" />
        <rect x="81" y="128" width="2.2" height="11" />
        <rect x="84.5" y="128" width="1.4" height="11" />
      </g>

      {/* Bottom hanging tab */}
      <rect x="54" y="172" width="22" height="8" rx="4" fill="#F8F6F2" stroke="#E0D9D0" strokeWidth="1" />
      <rect x="61" y="174.5" width="8" height="3" rx="1.5" fill="#D8D1C8" />
    </svg>
  );
}

export default function BloodBagButton({
  component,
  bloodGroup,
  active = false,
  onClick,
  onHover,
  variant = "hero",
  badgeText,
}: BloodBagButtonProps) {
  const spec = COMPONENT_SPECS[component] ?? COMPONENT_SPECS.PRBC_SAGM;

  if (variant === "thumb") {
    return (
      <div className="relative inline-flex items-center justify-center shrink-0">
        <BloodBagSvg
          component={component}
          bloodGroup={bloodGroup}
          className="w-10 h-14 drop-shadow-sm"
          active={active}
          animateFlow={false}
        />
      </div>
    );
  }

  if (variant === "chip") {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`group flex items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition-all duration-200 ${
          active
            ? "bg-white border-crimson-600/50 shadow-card"
            : "bg-[#F7F5F2] border-[#E6E0D8] hover:bg-white"
        }`}
      >
        <BloodBagSvg
          component={component}
          bloodGroup={bloodGroup}
          className="w-7 h-10 shrink-0"
          active={active}
          animateFlow={false}
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-ink-900">{spec.bagCode}</span>
            {badgeText && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[#ECE8E2] text-ink-700">
                {badgeText}
              </span>
            )}
          </div>
          <div className="text-[11px] text-ink-500 truncate">{spec.clinicalName}</div>
        </div>
      </button>
    );
  }

  // Hero interactive blood-bag bottle with flowing liquid illusion
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onHover}
      onFocus={onHover}
      aria-pressed={active}
      className="group relative flex flex-col items-center focus:outline-none select-none cursor-pointer"
    >
      <div
        className={`transition-all duration-200 ease-out ${
          active
            ? "-translate-y-2.5 scale-[1.07] drop-shadow-[0_24px_26px_rgba(95,22,24,0.22)]"
            : "opacity-95 hover:opacity-100 hover:-translate-y-1.5 hover:scale-[1.03] drop-shadow-[0_14px_20px_rgba(55,35,32,0.13)]"
        }`}
      >
        <BloodBagSvg
          component={component}
          bloodGroup={bloodGroup}
          className="w-24 h-36 sm:w-28 sm:h-44 md:w-[126px] md:h-[188px]"
          active={active}
          animateFlow
        />
      </div>

      {/* Ringed red dot indicator under active bottle */}
      <div className="mt-4 h-5 flex items-center justify-center">
        {active ? (
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-crimson-600/35 bg-white/90">
            <span className="w-1.5 h-1.5 rounded-full bg-crimson-600" />
          </span>
        ) : (
          <span className="w-1.5 h-1.5 rounded-full bg-[#CFC8BF] opacity-0 group-hover:opacity-100 transition-opacity" />
        )}
      </div>
    </button>
  );
}
