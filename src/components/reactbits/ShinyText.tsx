interface ShinyTextProps {
  text: string;
  speed?: number;
  darkMode?: boolean;
  style?: React.CSSProperties;
}

export function ShinyText({ text, speed = 4.5, darkMode = false, style }: ShinyTextProps) {
  return (
    <span
      className={`rb-shiny-text ${darkMode ? 'rb-shiny-dark' : 'rb-shiny-light'}`}
      style={{
        animationDuration: `${speed}s`,
        ...style,
      }}
    >
      {text}
    </span>
  );
}
