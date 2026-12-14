import { useEffect, useState, type ReactNode } from 'react';

interface AnimatedContentProps {
  children: ReactNode;
  distance?: number;
  duration?: number;
  delay?: number;
  style?: React.CSSProperties;
}

export function AnimatedContent({
  children,
  distance = 14,
  duration = 320,
  delay = 0,
  style,
}: AnimatedContentProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div
      className="rb-animated-content"
      style={{
        height: '100%',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translate3d(0, 0, 0)' : `translate3d(0, ${distance}px, 0)`,
        transition: `opacity ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, transform ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`,
        willChange: 'opacity, transform',
        ...style,
      }}
    >
      {children}
    </div>
  );
}
