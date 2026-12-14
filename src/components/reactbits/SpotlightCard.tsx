import { useRef, type ReactNode } from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  spotlightColor?: string;
  className?: string;
  style?: React.CSSProperties;
}

export function SpotlightCard({
  children,
  spotlightColor = 'rgba(217, 119, 6, 0.16)',
  className = '',
  style,
}: SpotlightCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    el.style.setProperty('--spotlight-color', spotlightColor);
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className={`rb-spotlight-card ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  );
}
