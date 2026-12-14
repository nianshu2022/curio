import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export interface GlassTabOption {
  value: string;
  label: ReactNode;
  ariaLabel?: string;
}

interface GlassTabsProps {
  value: string;
  options: GlassTabOption[];
  onChange: (value: string) => void;
  label: string;
  darkMode?: boolean;
}

interface LensRect {
  left: number;
  width: number;
}

export function GlassTabs({
  value,
  options,
  onChange,
  label,
  darkMode = false,
}: GlassTabsProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const [lens, setLens] = useState<LensRect | null>(null);
  const [sliding, setSliding] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dragLeft, setDragLeft] = useState<number | null>(null);
  const [velocityStretch, setVelocityStretch] = useState(0);

  const slideTimerRef = useRef<number | null>(null);
  const dragInfoRef = useRef<{
    pointerId: number;
    startX: number;
    lastX: number;
    lensStartLeft: number;
    lensWidth: number;
    moved: boolean;
  } | null>(null);

  const measureActive = useCallback(() => {
    const track = trackRef.current;
    const activeBtn = itemRefs.current.get(value);
    if (!track || !activeBtn) return;
    const trackRect = track.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    setLens({
      left: btnRect.left - trackRect.left,
      width: btnRect.width,
    });
  }, [value]);

  useLayoutEffect(() => {
    measureActive();
  }, [measureActive, options.length]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const ro = new ResizeObserver(measureActive);
    ro.observe(track);
    window.addEventListener('resize', measureActive);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureActive);
      if (slideTimerRef.current) window.clearTimeout(slideTimerRef.current);
    };
  }, [measureActive]);

  const selectValue = (nextValue: string) => {
    if (nextValue === value) return;
    setSliding(true);
    onChange(nextValue);
    if (slideTimerRef.current) window.clearTimeout(slideTimerRef.current);
    slideTimerRef.current = window.setTimeout(() => setSliding(false), 420);
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !lens || !trackRef.current) return;
    const trackRect = trackRef.current.getBoundingClientRect();
    const localX = e.clientX - trackRect.left;
    const onActiveLens = localX >= lens.left && localX <= lens.left + lens.width;
    if (!onActiveLens) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragInfoRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      lastX: e.clientX,
      lensStartLeft: lens.left,
      lensWidth: lens.width,
      moved: false,
    };
  };

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const info = dragInfoRef.current;
    const track = trackRef.current;
    if (!info || info.pointerId !== e.pointerId || !track) return;

    const dx = e.clientX - info.startX;
    const vx = e.clientX - info.lastX;
    info.lastX = e.clientX;

    if (!info.moved && Math.abs(dx) > 5) {
      info.moved = true;
      setDragging(true);
      setSliding(true);
    }

    if (info.moved) {
      const trackRect = track.getBoundingClientRect();
      const pad = 4;
      const maxLeft = Math.max(pad, trackRect.width - info.lensWidth - pad);
      const nextLeft = Math.min(Math.max(pad, info.lensStartLeft + dx), maxLeft);
      setDragLeft(nextLeft);
      setVelocityStretch(Math.min(0.14, Math.abs(vx) * 0.012));

      const centerX = trackRect.left + nextLeft + info.lensWidth / 2;
      let closestVal = value;
      let closestDist = Infinity;
      for (const opt of options) {
        const btn = itemRefs.current.get(opt.value);
        if (!btn) continue;
        const r = btn.getBoundingClientRect();
        const dist = Math.abs(centerX - (r.left + r.width / 2));
        if (dist < closestDist) {
          closestDist = dist;
          closestVal = opt.value;
        }
      }
      if (closestVal !== value) {
        onChange(closestVal);
      }
    }
  };

  const handleTrackPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const info = dragInfoRef.current;
    if (!info || info.pointerId !== e.pointerId) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    dragInfoRef.current = null;
    if (info.moved) {
      setDragging(false);
      setDragLeft(null);
      setVelocityStretch(0);
      if (slideTimerRef.current) window.clearTimeout(slideTimerRef.current);
      slideTimerRef.current = window.setTimeout(() => setSliding(false), 320);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = options.findIndex((o) => o.value === value);
    if (idx === -1) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = options[(idx + 1) % options.length];
      selectValue(next.value);
      itemRefs.current.get(next.value)?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = options[(idx - 1 + options.length) % options.length];
      selectValue(prev.value);
      itemRefs.current.get(prev.value)?.focus();
    }
  };

  const currentLeft = dragging && dragLeft !== null ? dragLeft : lens?.left ?? 4;
  const dragScaleX = dragging ? 1 + velocityStretch : sliding ? 1.04 : 1;
  const dragScaleY = dragging ? 1 - velocityStretch * 0.4 : sliding ? 0.96 : 1;

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={label}
      onKeyDown={handleKeyDown}
      onPointerDown={handleTrackPointerDown}
      onPointerMove={handleTrackPointerMove}
      onPointerUp={handleTrackPointerUp}
      onPointerCancel={handleTrackPointerUp}
      className={`glass-tabs-track ${darkMode ? 'glass-tabs-dark' : 'glass-tabs-light'}`}
    >
      {/* Sleek Liquid Glass Sliding Pill (sits cleanly behind crisp labels) */}
      {lens && (
        <div
          aria-hidden="true"
          className={`glass-tabs-lens ${dragging ? 'glass-tabs-lens-dragging' : ''}`}
          style={{
            width: `${lens.width}px`,
            transform: `translate3d(${currentLeft}px, 0, 0) scale(${dragScaleX}, ${dragScaleY})`,
          }}
        />
      )}

      {/* Crisp Interactive Tab Labels */}
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) itemRefs.current.set(opt.value, el);
              else itemRefs.current.delete(opt.value);
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={opt.ariaLabel}
            tabIndex={selected ? 0 : -1}
            onClick={() => selectValue(opt.value)}
            className={`glass-tabs-item ${selected ? 'glass-tabs-item-active' : ''}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
