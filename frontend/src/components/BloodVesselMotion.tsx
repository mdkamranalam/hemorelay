import { Droplet } from "lucide-react";
import { useId } from "react";
import { COMPONENT_SPECS } from "../constants/components";
import type { ComponentCode, MatchCandidate } from "../types";
import BloodBagButton from "./BloodBagButton";

interface BloodVesselMotionProps {
  activeComponent: ComponentCode;
  topCandidate?: MatchCandidate | null;
  onClaimTop?: (candidate: MatchCandidate) => void;
  flowLabel?: string;
}

// Straight-to-gentle-curve coordinates well inside the lumen (x ~ 148..224 across y=0..540)
const LUMEN_CELLS_FRONT = [
  { x: 158, y: 26, rx: 13, ry: 10, rot: 14 },
  { x: 196, y: 44, rx: 16, ry: 13, rot: -22 },
  { x: 174, y: 74, rx: 14, ry: 11, rot: 38 },
  { x: 210, y: 98, rx: 15, ry: 12, rot: -14 },
  { x: 156, y: 122, rx: 17, ry: 14, rot: 25 },
  { x: 188, y: 146, rx: 13, ry: 10, rot: -35 },
  { x: 214, y: 172, rx: 15, ry: 12, rot: 18 },
  { x: 168, y: 198, rx: 16, ry: 13, rot: 52 },
  { x: 198, y: 224, rx: 14, ry: 11, rot: -16 },
  { x: 154, y: 252, rx: 15, ry: 12, rot: 30 },
  { x: 184, y: 278, rx: 12, ry: 9.5, rot: -45 },
  { x: 214, y: 302, rx: 16, ry: 13, rot: 10 },
  { x: 166, y: 328, rx: 14, ry: 11, rot: -28 },
  { x: 198, y: 356, rx: 17, ry: 13.5, rot: 38 },
  { x: 158, y: 384, rx: 13, ry: 10.5, rot: -8 },
  { x: 190, y: 410, rx: 15, ry: 12, rot: 48 },
  { x: 216, y: 438, rx: 13.5, ry: 11, rot: -33 },
  { x: 172, y: 466, rx: 16, ry: 13, rot: 19 },
  { x: 204, y: 494, rx: 14, ry: 11, rot: -41 },
  { x: 178, y: 522, rx: 15, ry: 12, rot: 62 },
];

const LUMEN_CELLS_BACK = [
  { x: 178, y: 36, rx: 18, ry: 14, rot: -15 },
  { x: 206, y: 112, rx: 17, ry: 13.5, rot: 27 },
  { x: 168, y: 186, rx: 19, ry: 15, rot: -52 },
  { x: 202, y: 264, rx: 18, ry: 14, rot: 11 },
  { x: 172, y: 344, rx: 17, ry: 13, rot: 33 },
  { x: 210, y: 422, rx: 19, ry: 15, rot: -20 },
  { x: 182, y: 498, rx: 17, ry: 13.5, rot: 16 },
];

function renderVesselCells(
  cells: typeof LUMEN_CELLS_FRONT,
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

export default function BloodVesselMotion({
  activeComponent,
  topCandidate,
  onClaimTop,
  flowLabel = "FLOW STATUS: OPTIMAL (120 ML/H)",
}: BloodVesselMotionProps) {
  const uid = useId().replace(/:/g, "");
  const spec = COMPONENT_SPECS[activeComponent] ?? COMPONENT_SPECS.PRBC_SAGM;

  return (
    <div className="relative h-full min-h-[440px] max-h-[510px] w-full flex items-center justify-center overflow-hidden">
      <svg
        viewBox="0 0 340 540"
        className="h-full w-full max-w-[400px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`vOuter-${uid}`} x1="80" y1="0" x2="260" y2="540" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DEB1B0" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#E9C8C7" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#D7A1A0" stopOpacity="0.45" />
          </linearGradient>
          <linearGradient id={`vInner-${uid}`} x1="100" y1="0" x2="240" y2="540" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5E3E2" stopOpacity="0.62" />
            <stop offset="50%" stopColor="#FAF0EF" stopOpacity="0.84" />
            <stop offset="100%" stopColor="#F1DBDA" stopOpacity="0.62" />
          </linearGradient>
          <radialGradient id={`vCell-${uid}`} cx="38%" cy="35%" r="65%">
            <stop offset="0%" stopColor={spec.cellLight} />
            <stop offset="55%" stopColor={spec.cellMid} />
            <stop offset="100%" stopColor={spec.cellDark} />
          </radialGradient>
          <filter id={`vBlur-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.9" />
          </filter>
          <clipPath id={`vClip-${uid}`}>
            <path d="M132 -20 C 118 155, 138 330, 142 560 L 234 560 C 238 330, 218 155, 232 -20 Z" />
          </clipPath>
        </defs>

        {/* Outer translucent vessel wall */}
        <path
          d="M118 -20 C 104 155, 124 330, 128 560 L 248 560 C 252 330, 232 155, 246 -20 Z"
          fill={`url(#vOuter-${uid})`}
        />
        {/* Inner lumen */}
        <path
          d="M132 -20 C 118 155, 138 330, 142 560 L 234 560 C 238 330, 218 155, 232 -20 Z"
          fill={`url(#vInner-${uid})`}
        />
        <path
          d="M132 -20 C 118 155, 138 330, 142 560"
          stroke="#D7A1A0"
          strokeOpacity="0.55"
          strokeWidth="2"
        />
        <path
          d="M232 -20 C 218 155, 238 330, 234 560"
          stroke="#D7A1A0"
          strokeOpacity="0.45"
          strokeWidth="2"
        />

        {/* Continuous seamless stream of cells filling the entire vessel */}
        <g clipPath={`url(#vClip-${uid})`}>
          <g filter={`url(#vBlur-${uid})`} className="animate-stream-down-slow" opacity="0.82">
            {renderVesselCells(LUMEN_CELLS_BACK, `vCell-${uid}`, spec.cellDark, -540)}
            {renderVesselCells(LUMEN_CELLS_BACK, `vCell-${uid}`, spec.cellDark, 0)}
          </g>
          <g className="animate-stream-down">
            {renderVesselCells(LUMEN_CELLS_FRONT, `vCell-${uid}`, spec.cellDark, -540)}
            {renderVesselCells(LUMEN_CELLS_FRONT, `vCell-${uid}`, spec.cellDark, 0)}
          </g>
        </g>

        {/* Subtle circular telemetry pins outside the clipped lumen */}
        <g transform="translate(116, 178)">
          <circle cx="0" cy="0" r="11" fill="#FFFFFF" fillOpacity="0.88" stroke="#DFD5CF" />
          <circle cx="0" cy="0" r="2.8" fill={spec.cellMid} />
        </g>
        <g transform="translate(242, 304)">
          <circle cx="0" cy="0" r="12" fill="#FFFFFF" fillOpacity="0.9" stroke="#DFD5CF" />
          <circle cx="0" cy="0" r="3" fill={spec.cellMid} />
        </g>
      </svg>

      {/* Telemetry label next to right pin */}
      <div className="absolute right-0 top-[56%] -translate-y-1/2 hidden sm:block pointer-events-none">
        <div className="text-[8.5px] font-mono tracking-[0.12em] uppercase text-ink-500 max-w-[100px] leading-relaxed">
          {flowLabel}
        </div>
      </div>

      {/* Floating bottom-right Ready Unit Card */}
      <div className="absolute bottom-2 right-1 left-1 sm:left-auto sm:w-[295px] bg-white/95 backdrop-blur-md border border-[#E6E0D8] rounded-2xl p-2.5 shadow-soft flex items-center gap-3">
        <BloodBagButton
          component={topCandidate?.component ?? activeComponent}
          bloodGroup={topCandidate?.bloodGroup}
          variant="thumb"
          active
        />

        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-ink-900 truncate">
            {spec.heroTitle} {topCandidate?.bloodGroup ?? (spec.bagCode === "O+" ? "O+" : "")}
          </div>
          <div className="text-[9.5px] font-mono text-ink-400 uppercase tracking-wider truncate mt-0.5">
            {spec.code} // IRRADIATED
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[9.5px] font-semibold text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              READY
            </span>
            <span className="text-xs font-semibold text-ink-900 truncate">
              {topCandidate ? `Unit #${topCandidate.unitId.slice(0, 6)}` : "Unit #A-2041"}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => topCandidate && onClaimTop?.(topCandidate)}
          title="Unit Action"
          className="w-9 h-9 rounded-xl bg-ink-900 hover:bg-crimson-600 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <Droplet className="w-4 h-4 fill-current" />
        </button>
      </div>
    </div>
  );
}
