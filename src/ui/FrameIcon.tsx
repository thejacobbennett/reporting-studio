import type { ReactElement } from 'react';

import type { NavFrame } from '../model';

/** Small diagram of a navigation frame for the frame picker. */
export function FrameIcon({ frame }: { frame: NavFrame }) {
  const c = 'currentColor';
  const art: Record<NavFrame, ReactElement> = {
    sidebar: <rect x={2} y={2} width={10} height={20} rx={1.5} fill={c} />,
    slim: <rect x={2} y={2} width={6} height={20} rx={1.5} fill={c} />,
    floating: <rect x={4} y={4} width={9} height={16} rx={2} fill={c} />,
    slimFloat: <rect x={4} y={4} width={5} height={16} rx={2} fill={c} />,
    iconRail: (
      <>
        <rect x={2} y={2} width={5} height={20} rx={1.5} fill={c} opacity={0.45} />
        {[6, 11, 16].map((y) => (
          <rect key={y} x={3} y={y} width={3} height={3} rx={0.8} fill={c} />
        ))}
      </>
    ),
    topRail: (
      <>
        <rect x={9} y={3} width={27} height={4} rx={1.5} fill={c} />
        <rect x={2} y={2} width={5} height={20} rx={1.5} fill={c} opacity={0.6} />
      </>
    ),
    top: <rect x={3} y={3} width={34} height={5} rx={1.5} fill={c} />,
    none: <rect x={4} y={4} width={10} height={2.5} rx={1.2} fill={c} />,
    notch: (
      <>
        <rect x={3} y={6} width={34} height={15} rx={2} fill={c} opacity={0.45} />
        <rect x={13} y={4} width={14} height={6} rx={2} fill={c} />
      </>
    ),
    folder: (
      <>
        <rect x={3} y={9} width={34} height={12} rx={1.5} fill={c} opacity={0.45} />
        <path d="M4 9 V5.5 Q4 4 5.5 4 H12.5 Q14 4 14 5.5 V9 Z" fill={c} />
        <path d="M15 9 V6.5 Q15 5 16.5 5 H22.5 Q24 5 24 6.5 V9 Z" fill={c} opacity={0.6} />
      </>
    ),
    filterPanel: (
      <>
        <rect x={2} y={2} width={11} height={20} rx={1.5} fill={c} opacity={0.45} />
        {[5, 9, 13].map((y) => (
          <rect key={y} x={4} y={y} width={7} height={2.2} rx={0.8} fill={c} />
        ))}
        <rect x={16} y={3} width={18} height={3.5} rx={1.5} fill={c} />
      </>
    ),
    capsule: (
      <>
        <rect x={9} y={3} width={22} height={6} rx={3} fill={c} opacity={0.45} />
        <rect x={10} y={4} width={8} height={4} rx={2} fill={c} />
      </>
    ),
  };
  return (
    <svg className="frame-icon" viewBox="0 0 40 24" aria-hidden>
      <rect x={0.75} y={0.75} width={38.5} height={22.5} rx={3} fill="none" stroke={c} strokeWidth={1.5} />
      {art[frame]}
    </svg>
  );
}
