import { useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';

import { cell, clampZone, frame, frameTargets, NAV_WIDTH, overlaps, SLICER_WIDTH, zoneRect, type FrameTarget } from '../layout';
import { nextTitle, uid, type LayoutConfig, type Zone } from '../model';
import { renderPageSvg } from '../render/svg';

type Handle = 'move' | 'e' | 's' | 'se' | 'draw';

interface Drag {
  handle: Handle;
  id: string;
  x: number;
  y: number;
  orig: Zone;
  moved: boolean;
}

interface ShellDrag {
  target: FrameTarget;
  x: number;
  orig: number;
  next: LayoutConfig | null;
}

interface Props {
  c: LayoutConfig;
  pageIndex: number;
  selected: string | null;
  showGrid: boolean;
  paneOpen: boolean;
  onSelect: (id: string | null) => void;
  /** Live update while dragging; `commit` marks the end of a gesture (one undo step). */
  onZones: (zones: Zone[], commit: boolean) => void;
  /** Shell resizes (header slicer width, navigation width). */
  onShell: (next: LayoutConfig, commit: boolean) => void;
}

/** The page mockup with an interactive overlay: draw, move and resize zones; select and resize shell elements. */
export function Canvas({ c, pageIndex, selected, showGrid, paneOpen, onSelect, onZones, onShell }: Props) {
  const f = useMemo(() => frame(c, pageIndex), [c, pageIndex]);
  const svg = useMemo(() => renderPageSvg(c, pageIndex, 'mockup', f, { paneOpen }), [c, pageIndex, f, paneOpen]);
  const overlay = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const shellDrag = useRef<ShellDrag | null>(null);
  const [active, setActive] = useState(false);
  const k = cell(c, f);
  const zones = c.pages[pageIndex]?.zones ?? [];
  const pitchX = k.w + k.gap;
  const pitchY = k.h + k.gap;
  const targets = useMemo(() => frameTargets(c, f, paneOpen), [c, f, paneOpen]);

  const point = (e: RPointerEvent) => {
    const m = overlay.current!.getScreenCTM();
    const pt = new DOMPoint(e.clientX, e.clientY);
    return m ? pt.matrixTransform(m.inverse()) : pt;
  };
  const cellAt = (x: number, y: number) => ({
    col: Math.max(0, Math.min(c.grid.cols - 1, Math.floor((x - f.content.x) / pitchX))),
    row: Math.max(0, Math.min(c.grid.rows - 1, Math.floor((y - f.content.y) / pitchY))),
  });

  const begin = (e: RPointerEvent, handle: Handle, zone: Zone) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const pt = point(e);
    overlay.current?.setPointerCapture(e.pointerId);
    drag.current = { handle, id: zone.id, x: pt.x, y: pt.y, orig: zone, moved: false };
    setActive(true);
    onSelect(zone.id);
  };

  const startDraw = (e: RPointerEvent) => {
    if (e.button !== 0) return;
    const pt = point(e);
    const { col, row } = cellAt(pt.x, pt.y);
    const zone: Zone = { id: uid(), kind: 'chart', chart: 'columnChart', title: nextTitle(zones, { kind: 'chart', chart: 'columnChart' }), col, row, w: 1, h: 1 };
    onZones([...zones, zone], false);
    begin(e, 'draw', zone);
  };

  const beginShell = (e: RPointerEvent, t: FrameTarget) => {
    if (e.button !== 0 || !t.resize) return;
    e.stopPropagation();
    overlay.current?.setPointerCapture(e.pointerId);
    shellDrag.current = { target: t, x: point(e).x, orig: t.resize === 'slicerWidth' ? c.slicerWidth : c.nav.width, next: null };
    setActive(true);
  };

  const move = (e: RPointerEvent) => {
    const sd = shellDrag.current;
    if (sd) {
      // Header slicers sit against the right edge, so their handle is on the left.
      const dx = (point(e).x - sd.x) / f.s;
      const next = structuredClone(c);
      if (sd.target.resize === 'slicerWidth') next.slicerWidth = Math.round(Math.max(SLICER_WIDTH.min, Math.min(SLICER_WIDTH.max, sd.orig - dx)));
      else next.nav.width = Math.round(Math.max(NAV_WIDTH.min, Math.min(NAV_WIDTH.max, sd.orig + dx)));
      sd.next = next;
      onShell(next, false);
      return;
    }
    const d = drag.current;
    if (!d) return;
    const pt = point(e);
    const dc = Math.round((pt.x - d.x) / pitchX);
    const dr = Math.round((pt.y - d.y) / pitchY);
    let next: Zone = d.orig;
    if (d.handle === 'move') next = { ...d.orig, col: d.orig.col + dc, row: d.orig.row + dr };
    else if (d.handle === 'e') next = { ...d.orig, w: d.orig.w + dc };
    else if (d.handle === 's') next = { ...d.orig, h: d.orig.h + dr };
    else if (d.handle === 'se') next = { ...d.orig, w: d.orig.w + dc, h: d.orig.h + dr };
    else {
      const end = cellAt(pt.x, pt.y);
      next = { ...d.orig, col: Math.min(d.orig.col, end.col), row: Math.min(d.orig.row, end.row), w: Math.abs(end.col - d.orig.col) + 1, h: Math.abs(end.row - d.orig.row) + 1 };
    }
    next = clampZone(c, next);
    if (dc || dr) d.moved = true;
    onZones(zones.some((z) => z.id === d.id) ? zones.map((z) => (z.id === d.id ? next : z)) : [...zones, next], false);
  };

  const end = () => {
    const sd = shellDrag.current;
    if (sd) {
      shellDrag.current = null;
      setActive(false);
      if (sd.next) onShell(sd.next, true);
      return;
    }
    const d = drag.current;
    drag.current = null;
    setActive(false);
    if (!d || (!d.moved && d.handle !== 'draw')) return;
    if (d.handle === 'draw') {
      // A click without a drag drops a sensibly sized zone instead of a 1 × 1 cell.
      const z = zones.find((x) => x.id === d.id);
      if (z && z.w === 1 && z.h === 1) {
        onZones(
          zones.map((x) => (x.id === d.id ? clampZone(c, { ...x, w: Math.round(c.grid.cols / 4), h: Math.round(c.grid.rows / 4) }) : x)),
          true,
        );
        return;
      }
    }
    onZones(zones, true);
  };

  const grid = [];
  if (showGrid || active) {
    for (let i = 0; i < c.grid.cols; i++) grid.push(<rect key={`c${i}`} x={f.content.x + i * pitchX} y={f.content.y} width={k.w} height={f.content.h} className="grid-col" />);
    for (let j = 1; j < c.grid.rows; j++)
      grid.push(<line key={`r${j}`} x1={f.content.x} x2={f.content.x + f.content.w} y1={f.content.y + j * pitchY - k.gap / 2} y2={f.content.y + j * pitchY - k.gap / 2} className="grid-row" />);
  }

  const hs = 14 * f.s;
  return (
    <div className="stage" style={{ aspectRatio: `${c.width} / ${c.height}` }}>
      <div className="stage-art" dangerouslySetInnerHTML={{ __html: svg }} />
      <svg ref={overlay} className={`stage-overlay${active ? ' dragging' : ''}`} viewBox={`0 0 ${c.width} ${c.height}`} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <rect
          x={f.content.x}
          y={f.content.y}
          width={f.content.w}
          height={f.content.h}
          className="draw-area"
          onPointerDown={(e) => {
            onSelect(null);
            startDraw(e);
          }}
        />
        {grid}
        {zones.map((z) => {
          const r = zoneRect(c, f, z);
          const sel = z.id === selected;
          const clash = zones.some((o) => o.id !== z.id && overlaps(o, z));
          return (
            <g key={z.id}>
              <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={c.cards.radius * f.s} className={`zone${sel ? ' selected' : ''}${clash ? ' clash' : ''}`} onPointerDown={(e) => begin(e, 'move', z)}>
                <title>{`${z.title} · ${z.w}×${z.h}`}</title>
              </rect>
              {sel && (
                <>
                  <rect x={r.x + r.w - hs / 2} y={r.y + r.h / 2 - hs} width={hs} height={hs * 2} className="handle ew" onPointerDown={(e) => begin(e, 'e', z)} />
                  <rect x={r.x + r.w / 2 - hs} y={r.y + r.h - hs / 2} width={hs * 2} height={hs} className="handle ns" onPointerDown={(e) => begin(e, 's', z)} />
                  <rect x={r.x + r.w - hs} y={r.y + r.h - hs} width={hs * 1.5} height={hs * 1.5} className="handle nwse" onPointerDown={(e) => begin(e, 'se', z)} />
                  <text x={r.x + 8 * f.s} y={r.y + r.h - 10 * f.s} className="zone-size" fontSize={13 * f.s}>{`${z.w} × ${z.h}`}</text>
                </>
              )}
            </g>
          );
        })}
        {targets.map((t) => {
          const sel = t.id === selected;
          const handleX = t.resize === 'slicerWidth' ? t.x - hs / 2 : t.x + t.w - hs / 2;
          return (
            <g key={t.id}>
              <rect
                x={t.x}
                y={t.y}
                width={t.w}
                height={t.h}
                rx={4 * f.s}
                className={`zone slot${sel ? ' selected' : ''}`}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  onSelect(t.id);
                }}
              >
                <title>{t.label}</title>
              </rect>
              {sel && t.resize && (
                <rect x={handleX} y={t.y + t.h / 2 - hs} width={hs} height={hs * 2} className="handle ew" onPointerDown={(e) => beginShell(e, t)}>
                  <title>{t.resize === 'slicerWidth' ? 'Drag to change the header slicer width' : 'Drag to change the navigation panel width'}</title>
                </rect>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
