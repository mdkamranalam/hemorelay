import { useId } from "react";
import { COMPONENT_SPECS } from "../constants/components";
import type { ComponentCode } from "../types";

const CELLS_FRONT = [
  { x: 48, y: 24, rx: 9, ry: 7, rot: 16 },
  { x: 145, y: 52, rx: 10.5, ry: 8, rot: -24 },
  { x: 96, y: 92, rx: 8, ry: 6.5, rot: 34 },
  { x: 256, y: 118, rx: 9.5, ry: 7.5, rot: -14 },
  { x: 64, y: 158, rx: 11, ry: 8.5, rot: 22 },
  { x: 204, y: 192, rx: 8.5, ry: 6.8, rot: -38 },
  { x: 318, y: 74, rx: 10, ry: 7.8, rot: 28 },
  { x: 368, y: 162, rx: 9, ry: 7, rot: -18 },
  { x: 132, y: 228, rx: 9.5, ry: 7.4, rot: 12 },
  { x: 288, y: 246, rx: 8.5, ry: 6.6, rot: -20 },
  { x: 34, y: 254, rx: 8, ry: 6.2, rot: 45 },
  { x: 388, y: 242, rx: 9, ry: 7, rot: -30 },
];

const CELLS_BACK = [
  { x: 112, y: 38, rx: 12, ry: 9.5, rot: -18 },
  { x: 230, y: 78, rx: 13, ry: 10, rot: 28 },
  { x: 342, y: 124, rx: 11.5, ry: 9, rot: -32 },
  { x: 174, y: 168, rx: 12.5, ry: 9.8, rot: 15 },
  { x: 292, y: 214, rx: 11.5, ry: 9, rot: -10 },
];

function renderCells(
  cells: typeof CELLS_FRONT,
  gradId: string,
  darkColor: string,
  yOffset = 0
) {
  return cells.map((c, idx) => (
    <g key={`${yOffset}-${idx}`} transform={`translate(${c.x}, ${c.y + yOffset}) rotate(${c.rot})`}>
      <ellipse cx="0" cy="0" rx={c.rx} ry={c.ry} fill={`url(#${gradId})`} />
      <ellipse cx="0.7" cy="0.7" rx={c.rx * 0.46} ry={c.ry * 0.4} fill={darkColor} fillOpacity="0.52" />
      <ellipse cx={-c.rx * 0.3} cy={-c.ry * 0.32} rx={c.rx * 0.24} ry={c.ry * 0.16} fill="#FFFFFF" fillOpacity="0.32" />
    </g>
  ));
}

export default function AmbientCellFlow({ component }: { component: ComponentCode }) {
  const uid = useId().replace(/:/g, "");
  const spec = COMPONENT_SPECS[component] ?? COMPONENT_SPECS.RDP;

  return (
    <svg
      viewBox="0 0 420 260"
      className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
      fill="none"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`ambCell-${uid}`} cx="36%" cy="34%" r="68%">
          <stop offset="0%" stopColor={spec.cellLight} />
          <stop offset="56%" stopColor={spec.cellMid} />
          <stop offset="100%" stopColor={spec.cellDark} />
        </radialGradient>
        <filter id={`ambBlur-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.7" />
        </filter>
        <linearGradient id={`ambFade-${uid}`} x1="0" y1="0" x2="0" y2="260" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="18%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="82%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <mask id={`ambMask-${uid}`}>
          <rect x="0" y="0" width="420" height="260" fill={`url(#ambFade-${uid})`} />
        </mask>
      </defs>

      <g mask={`url(#ambMask-${uid})`}>
        <g filter={`url(#ambBlur-${uid})`} className="animate-ambient-flow-slow" opacity="0.6">
          {renderCells(CELLS_BACK, `ambCell-${uid}`, spec.cellDark, 0)}
          {renderCells(CELLS_BACK, `ambCell-${uid}`, spec.cellDark, 280)}
        </g>
        <g className="animate-ambient-flow" opacity="0.88">
          {renderCells(CELLS_FRONT, `ambCell-${uid}`, spec.cellDark, 0)}
          {renderCells(CELLS_FRONT, `ambCell-${uid}`, spec.cellDark, 280)}
        </g>
      </g>
    </svg>
  );
}
