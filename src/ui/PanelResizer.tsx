import type { PointerEvent as RPointerEvent } from 'react';

const clamp = (w: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, w)));

/** Drag handle between a side panel and the canvas. Double-click resets; arrow keys nudge. */
export function PanelResizer({ side, width, onWidth, min, max, reset }: { side: 'left' | 'right'; width: number; onWidth: (w: number) => void; min: number; max: number; reset: number }) {
  const dir = side === 'left' ? 1 : -1;
  const start = (e: RPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const x0 = e.clientX;
    const w0 = width;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => onWidth(clamp(w0 + dir * (ev.clientX - x0), min, max));
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      document.body.classList.remove('resizing');
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    document.body.classList.add('resizing');
  };
  return (
    <div
      className="resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize the ${side} panel`}
      aria-valuenow={width}
      tabIndex={0}
      title="Drag to resize · double-click to reset"
      onPointerDown={start}
      onDoubleClick={() => onWidth(reset)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onWidth(clamp(width - 20 * dir, min, max));
        if (e.key === 'ArrowRight') onWidth(clamp(width + 20 * dir, min, max));
      }}
    />
  );
}
