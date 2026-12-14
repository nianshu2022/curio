import { useEffect, useRef, useState } from 'react';
import { ShinyText } from './reactbits/ShinyText';

interface LogoIntroSplashProps {
  darkMode: boolean;
  onExitStart?: () => void;
  onFinish: () => void;
}

export function LogoIntroSplash({ darkMode, onExitStart, onFinish }: LogoIntroSplashProps) {
  const [exiting, setExiting] = useState(false);
  const exitStartedRef = useRef(false);

  const beginExit = () => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;
    setExiting(true);
    onExitStart?.();
  };

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onExitStart?.();
      onFinish();
      return;
    }

    const exitTimer = window.setTimeout(() => {
      beginExit();
    }, 1800);

    const doneTimer = window.setTimeout(() => {
      onFinish();
    }, 2600);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onFinish, onExitStart]);

  const handleSkip = () => {
    if (exitStartedRef.current) return;
    beginExit();
    window.setTimeout(onFinish, 520);
  };

  return (
    <div
      className={`p2m-splash ${darkMode ? 'p2m-splash-dark' : 'p2m-splash-light'} ${
        exiting ? 'p2m-splash-exiting' : ''
      }`}
    >
      <div className="p2m-splash-inner">
        <div className="p2m-stage">
          <div className="p2m-halo" aria-hidden="true" />
          <div className="p2m-side-peek-mask" aria-hidden="true">
            <div className="p2m-mascot-sprite" />
          </div>
          <svg
            className="p2m-svg"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 64 64"
            fill="none"
          >
            <defs>
              <linearGradient
                id="p2m-curio-bg"
                x1="8"
                y1="6"
                x2="56"
                y2="58"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#FBBF24" />
                <stop offset="52%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#92400E" />
              </linearGradient>
              <linearGradient
                id="p2m-curio-sheen"
                x1="12"
                y1="6"
                x2="48"
                y2="38"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </defs>

            <rect
              className="p2m-tile"
              x="2"
              y="2"
              width="60"
              height="60"
              rx="16"
              fill="url(#p2m-curio-bg)"
            />
            <rect
              className="p2m-rim"
              x="3"
              y="3"
              width="58"
              height="58"
              rx="15"
              stroke="url(#p2m-curio-sheen)"
              strokeWidth="1.5"
            />
            <path
              className="p2m-arc"
              pathLength={1}
              d="M42.8 21.2C39.9 18 35.7 16 31 16C22.2 16 15 23.2 15 32C15 40.8 22.2 48 31 48C35.7 48 39.9 46 42.8 42.8"
              stroke="#FFFBEB"
              strokeWidth="5.6"
              strokeLinecap="round"
            />
            <path
              className="p2m-spark"
              d="M41.5 23.5C42.1 28.1 43.9 29.9 48.5 30.5C43.9 31.1 42.1 32.9 41.5 37.5C40.9 32.9 39.1 31.1 34.5 30.5C39.1 29.9 40.9 28.1 41.5 23.5Z"
              fill="#FFFBEB"
            />
          </svg>
        </div>

        <div className="p2m-wordmark">
          <span className="p2m-wordmark-title">
            <ShinyText text="Curio · 奇物志" darkMode={darkMode} />
          </span>
          <span
            className="p2m-wordmark-sub"
            style={{ color: darkMode ? '#d6d3d1' : '#57534e' }}
          >
            CURATED WEB ARCHIVE
          </span>
        </div>
      </div>
      <button className="p2m-splash-skip" type="button" onClick={handleSkip}>
        跳过开场
      </button>
    </div>
  );
}
