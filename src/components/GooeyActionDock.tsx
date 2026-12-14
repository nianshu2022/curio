import { useEffect, useRef, useState } from 'react';
import { Tooltip } from 'antd';
import {
  MoonOutlined,
  PlusOutlined,
  SunOutlined,
  SwapOutlined,
} from '@ant-design/icons';

interface GooeyActionDockProps {
  darkMode: boolean;
  isAdmin: boolean;
  onToggleTheme: (e: React.MouseEvent) => void;
  onAddBookmark: () => void;
  onOpenImportExport: () => void;
}

export function GooeyActionDock({
  darkMode,
  isAdmin,
  onToggleTheme,
  onAddBookmark,
  onOpenImportExport,
}: GooeyActionDockProps) {
  const [open, setOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const baseOrbClass = darkMode ? 'curio-gooey-orb-dark' : 'curio-gooey-orb-light';

  // Visitor mode: single tactile floating theme toggle button
  if (!isAdmin) {
    return (
      <div className="curio-gooey-dock">
        <Tooltip title={darkMode ? '切换浅色画廊' : '切换深色暗室'} placement="left">
          <button
            type="button"
            className={`curio-gooey-orb ${baseOrbClass}`}
            onClick={onToggleTheme}
            aria-label={darkMode ? '切换浅色模式' : '切换深色模式'}
            style={{ fontSize: 19 }}
          >
            {darkMode ? <SunOutlined /> : <MoonOutlined />}
          </button>
        </Tooltip>
      </div>
    );
  }

  // Admin mode: LeiBox-inspired Gooey Liquid Expanding Dock
  const satellites = [
    {
      key: 'theme',
      title: darkMode ? '切换浅色画廊' : '切换深色暗室',
      icon: darkMode ? <SunOutlined /> : <MoonOutlined />,
      offsetY: -64,
      delay: '0ms',
      onClick: (e: React.MouseEvent) => {
        onToggleTheme(e);
        setOpen(false);
      },
    },
    {
      key: 'import',
      title: '导入 / 导出备份',
      icon: <SwapOutlined />,
      offsetY: -126,
      delay: '35ms',
      onClick: () => {
        onOpenImportExport();
        setOpen(false);
      },
    },
    {
      key: 'add',
      title: '收藏新网站',
      icon: <PlusOutlined />,
      offsetY: -188,
      delay: '70ms',
      primary: true,
      onClick: () => {
        onAddBookmark();
        setOpen(false);
      },
    },
  ];

  return (
    <div ref={dockRef} className="curio-gooey-dock">
      {/* Hidden SVG Gooey Metaball Filter */}
      <svg
        width="0"
        height="0"
        style={{ position: 'absolute', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <defs>
          <filter id="curio-gooey-filter">
            <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      {/* Filtered Liquid Blob Layer (provides authentic gooey stretch) */}
      <div className="curio-gooey-layer" aria-hidden="true" style={{ pointerEvents: 'none' }}>
        {satellites.map((item) => (
          <div
            key={`blob-${item.key}`}
            className={`curio-gooey-orb ${item.primary ? 'curio-gooey-orb-primary' : baseOrbClass}`}
            style={{
              transform: open
                ? `translate3d(0, ${item.offsetY}px, 0) scale(0.92)`
                : 'translate3d(0, 0, 0) scale(0.75)',
              transitionDelay: open ? item.delay : '0ms',
              boxShadow: 'none',
            }}
          />
        ))}
        <div className="curio-gooey-orb curio-gooey-orb-primary" style={{ boxShadow: 'none' }} />
      </div>

      {/* Crisp Interactive Foreground Layer (razor-sharp icons & tooltips) */}
      <div style={{ position: 'absolute', inset: 0 }}>
        {satellites.map((item) => (
          <Tooltip key={item.key} title={open ? item.title : ''} placement="left">
            <button
              type="button"
              className={`curio-gooey-orb ${item.primary ? 'curio-gooey-orb-primary' : baseOrbClass}`}
              onClick={item.onClick}
              aria-label={item.title}
              tabIndex={open ? 0 : -1}
              style={{
                fontSize: 18,
                transform: open
                  ? `translate3d(0, ${item.offsetY}px, 0) scale(0.92)`
                  : 'translate3d(0, 0, 0) scale(0.6)',
                opacity: open ? 1 : 0,
                pointerEvents: open ? 'auto' : 'none',
                transitionDelay: open ? item.delay : '0ms',
              }}
            >
              {item.icon}
            </button>
          </Tooltip>
        ))}

        <Tooltip title={open ? '收起菜单' : '快捷操作'} placement="left">
          <button
            type="button"
            className="curio-gooey-orb curio-gooey-orb-primary"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? '收起快捷菜单' : '展开快捷菜单'}
            style={{ fontSize: 20 }}
          >
            <PlusOutlined
              style={{
                transition: 'transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)',
                transform: open ? 'rotate(45deg)' : 'rotate(0deg)',
              }}
            />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}
