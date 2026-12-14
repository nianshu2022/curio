import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Button, Flex, Popover, Space, Tag, Tooltip, Typography } from 'antd';
import type { TooltipPlacement } from 'antd/es/tooltip';
import { ExportOutlined, ReloadOutlined, StarOutlined } from '@ant-design/icons';
import { ClickSpark } from './reactbits/ClickSpark';
import type { Bookmark } from '../types';

const { Text, Paragraph } = Typography;

const STAND_W = 104;
const STAND_H = 120;
const PEEK_W = 112;
const PEEK_H = 86;
const EDGE_MARGIN = 12;
const STORAGE_KEY = 'th_mascot_pos';

type PetMood = 'idle' | 'hop' | 'wiggle' | 'sleep';

const LANDING_QUIPS = ['落地啦～', '这里视野不错！', '换个风水宝地 ✨', '站稳啦！'];
const IDLE_QUIPS = ['点我随机逛逛 ✨', '今天收了什么宝藏？', '守着你的奇物志～'];
const PERCH_QUIPS = ['在找什么宝藏呀？👀', '我趴这儿陪你找～', '让我看看你要搜啥 ✨'];

interface MascotCompanionProps {
  bookmarks: Bookmark[];
  darkMode: boolean;
  isSearching?: boolean;
  searchFocused?: boolean;
  searchAnchorRef?: RefObject<HTMLDivElement | null>;
  onVisit: (bookmark: Bookmark) => void;
}

interface Pos {
  x: number;
  y: number;
}

function clampPos(x: number, y: number, w = STAND_W, h = STAND_H): Pos {
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - w - EDGE_MARGIN);
  const maxY = Math.max(EDGE_MARGIN, window.innerHeight - h - EDGE_MARGIN);
  return {
    x: Math.min(Math.max(EDGE_MARGIN, x), maxX),
    y: Math.min(Math.max(EDGE_MARGIN, y), maxY),
  };
}

function getInitialPos(): Pos {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Pos>;
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampPos(parsed.x, parsed.y);
      }
    }
  } catch {
    // ignore invalid storage
  }
  return clampPos(24, window.innerHeight - STAND_H - 24);
}

export function MascotCompanion({
  bookmarks,
  darkMode,
  isSearching = false,
  searchFocused = false,
  searchAnchorRef,
  onVisit,
}: MascotCompanionProps) {
  const [homePos, setHomePos] = useState<Pos>(() => getInitialPos());
  const [pos, setPos] = useState<Pos>(() => getInitialPos());
  const [perched, setPerched] = useState(false);
  const [manualPerch, setManualPerch] = useState(false);
  const [gliding, setGliding] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dragTilt, setDragTilt] = useState(0);
  const [bouncing, setBouncing] = useState(false);
  const [mood, setMood] = useState<PetMood>('idle');
  const [quip, setQuip] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Bookmark | null>(null);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const bounceTimerRef = useRef<number | null>(null);
  const glideTimerRef = useRef<number | null>(null);
  const quipTimerRef = useRef<number | null>(null);
  const returnTimerRef = useRef<number | null>(null);
  const lastActiveRef = useRef<number>(Date.now());

  const showQuip = useCallback((text: string, duration = 2200) => {
    setQuip(text);
    if (quipTimerRef.current) window.clearTimeout(quipTimerRef.current);
    quipTimerRef.current = window.setTimeout(() => setQuip(null), duration);
  }, []);

  const wakeUp = useCallback(() => {
    lastActiveRef.current = Date.now();
    setMood((m) => (m === 'sleep' ? 'idle' : m));
  }, []);

  const triggerBounce = useCallback(() => {
    setBouncing(true);
    if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current);
    bounceTimerRef.current = window.setTimeout(() => setBouncing(false), 500);
  }, []);

  const computePerchPos = useCallback((): Pos | null => {
    const anchor = searchAnchorRef?.current;
    if (!anchor) return null;
    const rect = anchor.getBoundingClientRect();
    if (rect.width === 0 || rect.top < 24 || rect.bottom > window.innerHeight) {
      return null;
    }
    return {
      x: Math.min(window.innerWidth - PEEK_W - 12, rect.right - PEEK_W - 34),
      y: rect.top - PEEK_H + 13,
    };
  }, [searchAnchorRef]);

  const climbToSearchBar = useCallback(
    (isManual = false) => {
      const target = computePerchPos();
      if (!target) return false;
      if (returnTimerRef.current) {
        window.clearTimeout(returnTimerRef.current);
        returnTimerRef.current = null;
      }
      wakeUp();
      setOpen(false);
      setGliding(true);
      setPerched(true);
      if (isManual) setManualPerch(true);
      setPos(target);
      if (glideTimerRef.current) window.clearTimeout(glideTimerRef.current);
      glideTimerRef.current = window.setTimeout(() => {
        setGliding(false);
        triggerBounce();
        showQuip(PERCH_QUIPS[Math.floor(Math.random() * PERCH_QUIPS.length)], 2400);
      }, 640);
      return true;
    },
    [computePerchPos, showQuip, triggerBounce, wakeUp]
  );

  const hopBackHome = useCallback(() => {
    setGliding(true);
    setPerched(false);
    setManualPerch(false);
    setPos(clampPos(homePos.x, homePos.y));
    if (glideTimerRef.current) window.clearTimeout(glideTimerRef.current);
    glideTimerRef.current = window.setTimeout(() => {
      setGliding(false);
      triggerBounce();
    }, 640);
  }, [homePos, triggerBounce]);

  useEffect(() => {
    return () => {
      if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current);
      if (glideTimerRef.current) window.clearTimeout(glideTimerRef.current);
      if (quipTimerRef.current) window.clearTimeout(quipTimerRef.current);
      if (returnTimerRef.current) window.clearTimeout(returnTimerRef.current);
    };
  }, []);

  // Automatically climb up onto the search bar when user focuses or types in search
  useEffect(() => {
    if (dragging) return;
    if (searchFocused || isSearching) {
      if (!perched) {
        climbToSearchBar(false);
      } else if (returnTimerRef.current) {
        window.clearTimeout(returnTimerRef.current);
        returnTimerRef.current = null;
      }
    } else if (perched && !manualPerch) {
      if (returnTimerRef.current) window.clearTimeout(returnTimerRef.current);
      returnTimerRef.current = window.setTimeout(() => {
        hopBackHome();
      }, 1100);
    }
  }, [searchFocused, isSearching, dragging, perched, manualPerch, climbToSearchBar, hopBackHome]);

  // Keep perched position locked to search bar on scroll/resize
  useEffect(() => {
    const syncPosition = () => {
      if (dragging) return;
      if (perched) {
        const target = computePerchPos();
        if (target) {
          setPos(target);
        } else if (!searchFocused && !isSearching) {
          hopBackHome();
        }
      } else {
        setHomePos((curr) => {
          const next = clampPos(curr.x, curr.y);
          setPos(next);
          return next;
        });
      }
    };
    window.addEventListener('resize', syncPosition);
    window.addEventListener('scroll', syncPosition, { passive: true });
    return () => {
      window.removeEventListener('resize', syncPosition);
      window.removeEventListener('scroll', syncPosition);
    };
  }, [dragging, perched, computePerchPos, searchFocused, isSearching, hopBackHome]);

  // Autonomous lively behaviors when standing at bottom
  useEffect(() => {
    if (dragging || open || isSearching || perched) return;
    const timer = window.setInterval(() => {
      const idleSec = (Date.now() - lastActiveRef.current) / 1000;
      if (idleSec > 28) {
        setMood('sleep');
        return;
      }
      const roll = Math.random();
      if (roll < 0.45) {
        setMood('hop');
        window.setTimeout(() => setMood((m) => (m === 'hop' ? 'idle' : m)), 700);
      } else if (roll < 0.85) {
        setMood('wiggle');
        window.setTimeout(() => setMood((m) => (m === 'wiggle' ? 'idle' : m)), 1450);
      } else {
        showQuip(IDLE_QUIPS[Math.floor(Math.random() * IDLE_QUIPS.length)], 2400);
      }
    }, 8500);
    return () => window.clearInterval(timer);
  }, [dragging, open, isSearching, perched, showQuip]);

  const pickRandom = (excludeId?: number) => {
    if (bookmarks.length === 0) {
      setPicked(null);
      return;
    }
    const pool =
      bookmarks.length > 1 && excludeId
        ? bookmarks.filter((b) => b.id !== excludeId)
        : bookmarks;
    const next = pool[Math.floor(Math.random() * pool.length)];
    setPicked(next);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    wakeUp();
    setGliding(false);
    setBouncing(false);
    setDragTilt(0);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const vx = e.clientX - d.lastX;
    d.lastX = e.clientX;
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      d.moved = true;
      setDragging(true);
      setOpen(false);
      if (perched) {
        setPerched(false);
        setManualPerch(false);
      }
    }
    if (d.moved) {
      setPos(clampPos(d.originX + dx, d.originY + dy));
      setDragTilt(Math.max(-16, Math.min(16, vx * 0.75)));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    dragRef.current = null;

    if (d.moved) {
      setDragging(false);
      setDragTilt(0);

      // Snap onto search bar rim if dropped near it!
      const anchor = searchAnchorRef?.current;
      if (anchor) {
        const rect = anchor.getBoundingClientRect();
        const cx = pos.x + STAND_W / 2;
        const cy = pos.y + STAND_H / 2;
        const nearSearch =
          cx >= rect.left - 40 &&
          cx <= rect.right + 40 &&
          cy >= rect.top - 110 &&
          cy <= rect.bottom + 50;
        if (nearSearch && climbToSearchBar(true)) {
          return;
        }
      }

      const clamped = clampPos(pos.x, pos.y);
      setPos(clamped);
      setHomePos(clamped);
      triggerBounce();
      showQuip(LANDING_QUIPS[Math.floor(Math.random() * LANDING_QUIPS.length)], 1800);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clamped));
      } catch {
        // ignore storage quota errors
      }
    } else {
      if (!perched) {
        setMood('hop');
        window.setTimeout(() => setMood((m) => (m === 'hop' ? 'idle' : m)), 700);
      } else {
        triggerBounce();
      }
      setOpen((prev) => {
        const next = !prev;
        if (next) pickRandom(picked?.id);
        return next;
      });
    }
  };

  const handleMascotKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      wakeUp();
      setOpen((prev) => {
        const next = !prev;
        if (next) pickRandom(picked?.id);
        return next;
      });
      return;
    }

    if (e.key === 'Escape' && open) {
      setOpen(false);
      return;
    }

    const moves: Record<string, Pos> = {
      ArrowUp: { x: 0, y: -24 },
      ArrowDown: { x: 0, y: 24 },
      ArrowLeft: { x: -24, y: 0 },
      ArrowRight: { x: 24, y: 0 },
    };
    const move = moves[e.key];
    if (!move) return;

    e.preventDefault();
    setPerched(false);
    setManualPerch(false);
    setHomePos((current) => {
      const next = clampPos(current.x + move.x, current.y + move.y);
      setPos(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const curW = perched ? PEEK_W : STAND_W;
  const curH = perched ? PEEK_H : STAND_H;
  const isRightHalf = pos.x + curW / 2 > window.innerWidth / 2;
  const isTopHalf = pos.y + curH / 2 < window.innerHeight / 2;
  const popoverPlacement: TooltipPlacement = isTopHalf
    ? isRightHalf
      ? 'bottomRight'
      : 'bottomLeft'
    : isRightHalf
      ? 'topRight'
      : 'topLeft';

  const popoverContent = (
    <div style={{ width: 270 }}>
      {picked ? (
        <Flex vertical gap={10}>
          <Flex align="center" gap={8}>
            <StarOutlined style={{ color: '#d97706' }} />
            <Text strong style={{ fontSize: 13.5 }}>
              奇奇帮你挑了一个宝藏！
            </Text>
          </Flex>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              background: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(217,119,6,0.06)',
              border: darkMode
                ? '1px solid rgba(255,255,255,0.08)'
                : '1px solid rgba(217,119,6,0.16)',
            }}
          >
            <Text strong ellipsis style={{ display: 'block', fontSize: 14 }}>
              {picked.title}
            </Text>
            {picked.description && (
              <Paragraph
                type="secondary"
                ellipsis={{ rows: 2 }}
                style={{ margin: '4px 0 0', fontSize: 12 }}
              >
                {picked.description}
              </Paragraph>
            )}
            {picked.category_name && (
              <Tag bordered={false} style={{ marginTop: 8, borderRadius: 999 }}>
                {picked.category_name}
              </Tag>
            )}
          </div>

          <Flex justify="space-between" align="center" gap={8}>
            <ClickSpark sparkSize={6} sparkRadius={14} sparkCount={6}>
              <Button
                size="small"
                shape="round"
                icon={<ReloadOutlined />}
                onClick={() => pickRandom(picked.id)}
                disabled={bookmarks.length <= 1}
              >
                换一个
              </Button>
            </ClickSpark>

            <Space size={6}>
              {perched && (
                <Button
                  size="small"
                  shape="round"
                  onClick={() => {
                    setOpen(false);
                    hopBackHome();
                  }}
                >
                  回下面
                </Button>
              )}
              <Button
                type="primary"
                size="small"
                shape="round"
                icon={<ExportOutlined />}
                onClick={() => {
                  onVisit(picked);
                  window.open(picked.url, '_blank', 'noopener,noreferrer');
                  setOpen(false);
                }}
              >
                去逛逛
              </Button>
            </Space>
          </Flex>
        </Flex>
      ) : (
        <Space direction="vertical" size={4}>
          <Text strong style={{ fontSize: 13.5 }}>
            你好，我是奇奇（Kuri）
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            点搜索框我会爬上去趴着陪你找，也可以把我拖到任意角落哦！
          </Text>
        </Space>
      )}
    </div>
  );

  return (
    <div
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        transition: gliding
          ? 'transform 640ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'none',
        zIndex: 45,
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      <Popover
        content={popoverContent}
        trigger={[]}
        placement={popoverPlacement}
        open={open}
        onOpenChange={setOpen}
      >
        <Tooltip
          title={
            open || dragging || quip
              ? ''
              : perched
                ? '趴在搜索框陪你找 · 可拖走或点击'
                : '点击随机推荐 · 点搜索框我会爬上去哦'
          }
          placement={isRightHalf ? 'left' : 'right'}
        >
          <div
            className={`curio-mascot-pet ${
              dragging
                ? 'curio-mascot-dragging'
                : bouncing
                  ? 'curio-mascot-bounce'
                  : perched
                    ? isSearching
                      ? 'curio-mascot-curious'
                      : ''
                    : mood === 'hop'
                      ? 'curio-mascot-hop'
                      : mood === 'wiggle'
                        ? 'curio-mascot-wiggle'
                        : mood === 'sleep'
                          ? 'curio-mascot-sleep'
                          : ''
            }`}
            style={
              dragging
                ? { transform: `scale(1.08) rotate(${dragTilt}deg)` }
                : perched && !bouncing && !isSearching
                  ? { animation: 'none' }
                  : undefined
            }
            onMouseEnter={wakeUp}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleMascotKeyDown}
            role="button"
            tabIndex={0}
            aria-label="奇奇互动宠物。按回车或空格打开推荐，方向键移动"
          >
            {quip && !open && !dragging && (
              <div
                className={`curio-mascot-bubble ${
                  darkMode ? 'curio-mascot-bubble-dark' : 'curio-mascot-bubble-light'
                }`}
              >
                {quip}
              </div>
            )}
            {mood === 'sleep' && !open && !dragging && !perched && !isSearching && (
              <span className="curio-zzz">zZz</span>
            )}
            {!perched && <div className="curio-mascot-star-aura" aria-hidden="true" />}
            <img
              src={perched ? '/mascot-peek.png' : '/mascot.png'}
              alt="奇奇 Kuri"
              draggable={false}
              style={{
                width: curW,
                height: curH,
                objectFit: 'contain',
                display: 'block',
                pointerEvents: 'none',
                filter: darkMode
                  ? 'drop-shadow(0 12px 22px rgba(0, 0, 0, 0.55))'
                  : 'drop-shadow(0 10px 18px rgba(180, 83, 9, 0.22))',
              }}
            />
          </div>
        </Tooltip>
      </Popover>
    </div>
  );
}
