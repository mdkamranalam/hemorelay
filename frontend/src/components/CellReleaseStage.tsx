import { useId } from "react";
import { COMPONENT_SPECS } from "../constants/components";
import type { ComponentCode } from "../types";

interface CellReleaseStageProps {
  component: ComponentCode;
  onNext: () => void;
  onBack: () => void;
}

// Rich plume of 3D cells spanning y=20..360 so the cloud is always lush from t=0ms
const PLUME_FRONT = [
  { x: 170, y: 270, rx: 14, ry: 11, rot: 15 },
  { x: 138, y: 235, rx: 17, ry: 13, rot: -22 },
  { x: 204, y: 225, rx: 15, ry: 12, rot: 32 },
  { x: 162, y: 195, rx: 19, ry: 15, rot: -10 },
  { x: 122, y: 175, rx: 14, ry: 11, rot: 45 },
  { x: 222, y: 168, rx: 16, ry: 13, rot: -35 },
  { x: 186, y: 150, rx: 18, ry: 14, rot: 18 },
  { x: 146, y: 128, rx: 15, ry: 12, rot: -48 },
  { x: 245, y: 120, rx: 18, ry: 14, rot: 22 },
  { x: 96, y: 110, rx: 17, ry: 13, rot: -18 },
  { x: 176, y: 95, rx: 20, ry: 16, rot: 8 },
  { x: 214, y: 82, rx: 15, ry: 12, rot: -26 },
  { x: 134, y: 68, rx: 18, ry: 14, rot: 38 },
  { x: 266, y: 62, rx: 14, ry: 11, rot: -12 },
  { x: 82, y: 54, rx: 16, ry: 13, rot: 28 },
  { x: 192, y: 42, rx: 17, ry: 13, rot: -42 },
  { x: 152, y: 26, rx: 14, ry: 11, rot: 14 },
  { x: 230, y: 20, rx: 16, ry: 12, rot: -16 },
  { x: 168, y: 315, rx: 12, ry: 9, rot: 20 },
  { x: 190, y: 342, rx: 13, ry: 10, rot: -25 },
];

const PLUME_BACK_BLUR = [
  { x: 110, y: 210, rx: 22, ry: 17, rot: 12 },
  { x: 236, y: 195, rx: 21, ry: 16, rot: -24 },
  { x: 156, y: 160, rx: 24, ry: 19, rot: 36 },
  { x: 208, y: 115, rx: 23, ry: 18, rot: -14 },
  { x: 74, y: 86, rx: 24, ry: 19, rot: 28 },
  { x: 268, y: 88, rx: 22, ry: 17, rot: -32 },
  { x: 144, y: 44, rx: 25, ry: 20, rot: 8 },
  { x: 222, y: 34, rx: 21, ry: 16, rot: -19 },
  { x: 184, y: 252, rx: 19, ry: 15, rot: 40 },
];

function renderCells(
  cells: typeof PLUME_FRONT,
  gradId: string,
  darkColor: string,
  yOffset = 0
) {
  return cells.map((c, idx) => (
    <g key={`${yOffset}-${idx}`} transform={`translate(${c.x}, ${c.y + yOffset}) rotate(${c.rot})`}>
      <ellipse cx="0" cy="0" rx={c.rx} ry={c.ry} fill={`url(#${gradId})`} />
      <ellipse cx="1" cy="1" rx={c.rx * 0.48} ry={c.ry * 0.42} fill={darkColor} fillOpacity="0.56" />
      <ellipse cx={-c.rx * 0.32} cy={-c.ry * 0.34} rx={c.rx * 0.25} ry={c.ry * 0.18} fill="#FFFFFF" fillOpacity="0.34" />
    </g>
  ));
}

export default function CellReleaseStage({
  component,
  onNext,
  onBack,
}: CellReleaseStageProps) {
  const uid = useId().replace(/:/g, "");
  const spec = COMPONENT_SPECS[component] ?? COMPONENT_SPECS.PRBC_SAGM;
  const titleLines = spec.phase2Title.split("\n");

  return (
    <div
      onClick={onNext}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onNext();
      }}
      className="relative flex-1 grid grid-cols-1 md:grid-cols-12 items-center min-h-[480px] overflow-hidden cursor-pointer select-none animate-phase-in"
    >
      {/* Left Editorial Copy */}
      <div
        className="md:col-span-4 z-10 pl-2 sm:pl-6 space-y-5"
        onClick={(e) => {
          e.stopPropagation();
          onBack();
        }}
      >
        <h1 className="text-3xl sm:text-[38px] font-light tracking-tight text-ink-900 leading-[1.12]">
          {titleLines[0]}
          <br />
          {titleLines[1]}
        </h1>
        <p className="text-[11.5px] text-ink-500 leading-relaxed max-w-[230px]">
          {spec.phase2Copy}
        </p>
        <div className="pt-2 text-[9px] font-mono uppercase tracking-[0.2em] text-ink-400">
          PHASE 02 // CELL RELEASE
        </div>
      </div>

      {/* Center Stage: Zoomed-in Top of Bottle + Seamless Upward Flowing Cell Cloud */}
      <div className="md:col-span-4 relative h-[460px] flex items-end justify-center overflow-visible">
        <svg
          viewBox="0 0 340 420"
          className="absolute -top-6 left-1/2 -translate-x-1/2 w-[360px] h-[420px] overflow-visible pointer-events-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id={`cell3d-${uid}`} cx="36%" cy="34%" r="68%">
              <stop offset="0%" stopColor={spec.cellLight} />
              <stop offset="56%" stopColor={spec.cellMid} />
              <stop offset="100%" stopColor={spec.cellDark} />
            </radialGradient>
            <filter id={`cellBlur-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.4" />
            </filter>
            {/* Fade plume smoothly above ports & near top edge */}
            <linearGradient id={`plumeMaskGrad-${uid}`} x1="0" y1="0" x2="0" y2="390" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
              <stop offset="78%" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <mask id={`plumeMask-${uid}`}>
              <rect x="-40" y="-40" width="420" height="430" fill={`url(#plumeMaskGrad-${uid})`} />
            </mask>
          </defs>

          <g mask={`url(#plumeMask-${uid})`}>
            {/* Blurred depth-of-field background cells */}
            <g filter={`url(#cellBlur-${uid})`} className="animate-stream-up-slow" opacity="0.88">
              {renderCells(PLUME_BACK_BLUR, `cell3d-${uid}`, spec.cellDark, 0)}
              {renderCells(PLUME_BACK_BLUR, `cell3d-${uid}`, spec.cellDark, 380)}
            </g>

            {/* Crisp foreground cells */}
            <g className="animate-stream-up">
              {renderCells(PLUME_FRONT, `cell3d-${uid}`, spec.cellDark, 0)}
              {renderCells(PLUME_FRONT, `cell3d-${uid}`, spec.cellDark, 380)}
            </g>
          </g>
        </svg>

        {/* Zoomed-in Top Half of Selected Bottle Rising from Bottom Edge */}
        <svg
          viewBox="0 0 260 220"
          className="relative z-10 w-[260px] sm:w-[290px] h-[215px] -mb-5 drop-shadow-[0_-10px_28px_rgba(45,25,22,0.1)] animate-zoom-bag"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={`zoomFluid-${uid}`} x1="130" y1="158" x2="130" y2="220" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={spec.fluidTop} />
              <stop offset="100%" stopColor={spec.fluidBottom} />
            </linearGradient>
            <linearGradient id={`zoomPouch-${uid}`} x1="130" y1="90" x2="130" y2="220" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.97" />
              <stop offset="100%" stopColor="#EFECE7" stopOpacity="0.92" />
            </linearGradient>
            <clipPath id={`zoomFluidClip-${uid}`}>
              <rect x="26" y="156" width="208" height="70" rx="18" />
            </clipPath>
          </defs>

          <rect x="74" y="20" width="22" height="72" rx="4" fill="#E6E1DA" />
          <rect x="69" y="13" width="32" height="14" rx="4" fill="#DDD7CE" />
          <rect x="78" y="28" width="6" height="58" rx="3" fill="#FFFFFF" fillOpacity="0.65" />

          <rect x="164" y="20" width="22" height="72" rx="4" fill="#E6E1DA" />
          <rect x="159" y="12" width="32" height="15" rx="4" fill={spec.capColor} />
          <rect x="168" y="28" width="6" height="58" rx="3" fill="#FFFFFF" fillOpacity="0.65" />

          <rect
            x="22"
            y="90"
            width="216"
            height="145"
            rx="38"
            fill={`url(#zoomPouch-${uid})`}
            stroke="#E4DDD4"
            strokeWidth="1.5"
          />
          <path d="M36 142 C 75 135, 185 135, 224 142" stroke="#E5DFD7" strokeWidth="1.5" />

          <g clipPath={`url(#zoomFluidClip-${uid})`}>
            <rect x="26" y="164" width="208" height="65" fill={`url(#zoomFluid-${uid})`} />
            <path
              d="M-10 166 Q 45 157, 105 166 T 220 166 T 330 166 L 330 192 L -10 192 Z"
              fill={spec.fluidTop}
              className="animate-liquid-wave"
            />
            <path
              d="M-10 166 Q 45 157, 105 166 T 220 166 T 330 166"
              stroke="#FFFFFF"
              strokeOpacity="0.38"
              strokeWidth="2"
              fill="none"
              className="animate-liquid-wave"
            />
          </g>
        </svg>
      </div>

      {/* Right Stacked KPI Readouts */}
      <div className="md:col-span-4 z-10 pr-2 sm:pr-8 md:pl-12 space-y-8 text-left">
        <div>
          <div className="text-[9px] font-mono uppercase tracking-[0.2em] text-ink-400">
            CROSS-MATCH TIME
          </div>
          <div className="mt-1.5 text-2xl sm:text-[28px] font-light tracking-tight text-ink-900 tabular-nums">
            &lt; 30 min
          </div>
        </div>

        <div className="w-16 h-px bg-[#E3DDD4]" />

        <div>
          <div className="text-[9px] font-mono uppercase tracking-[0.2em] text-ink-400">
            COMPATIBILITY
          </div>
          <div className="mt-1.5 text-2xl sm:text-[28px] font-light tracking-tight text-ink-900 tabular-nums">
            99.8%
          </div>
        </div>
      </div>
    </div>
  );
}
