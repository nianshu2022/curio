import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  App as AntApp,
  Button,
  Card,
  Col,
  ConfigProvider,
  Divider,
  Flex,
  Form,
  Grid,
  Input,
  Layout,
  Popconfirm,
  Popover,
  Result,
  Row,
  Segmented,
  Select,
  Skeleton,
  Space,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd';
import type { InputRef } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import {
  AppstoreOutlined,
  BarChartOutlined,
  BarsOutlined,
  BookOutlined,
  ClearOutlined,
  DeleteOutlined,
  FolderAddOutlined,
  GlobalOutlined,
  LockOutlined,
  LogoutOutlined,
  PlusOutlined,
  RobotOutlined,
  SearchOutlined,
  SwapOutlined,
  TagOutlined,
} from '@ant-design/icons';
import { api } from './api';
import { BookmarkCard } from './components/BookmarkCard';
import { CATEGORY_ICON_OPTIONS, CategoryIcon } from './components/CategoryIcon';
import { GlassTabs } from './components/GlassTabs';
import { GooeyActionDock } from './components/GooeyActionDock';
import { LogoIntroSplash } from './components/LogoIntroSplash';
import { MascotCompanion } from './components/MascotCompanion';
import { AnimatedContent } from './components/reactbits/AnimatedContent';
import { ClickSpark } from './components/reactbits/ClickSpark';
import { ShinyText } from './components/reactbits/ShinyText';

const AnalyticsModal = lazy(() =>
  import('./components/AnalyticsModal').then((m) => ({ default: m.AnalyticsModal }))
);
const BookmarkModal = lazy(() =>
  import('./components/BookmarkModal').then((m) => ({ default: m.BookmarkModal }))
);
const ImportExportModal = lazy(() =>
  import('./components/ImportExportModal').then((m) => ({ default: m.ImportExportModal }))
);
const LoginModal = lazy(() =>
  import('./components/LoginModal').then((m) => ({ default: m.LoginModal }))
);
import type {
  AuthState,
  Bookmark,
  Category,
  ItemType,
  SiteAnalytics,
  SortMode,
  TagItem,
  ViewMode,
} from './types';

const { Content, Footer } = Layout;
const { Text, Paragraph } = Typography;
const { useBreakpoint } = Grid;
const searchExamples = ["找免费的开源图标", "适合 Vue 的动效组件", "哪里能找网页设计灵感？"];

function CurioApp({
  darkMode,
  onToggleTheme,
}: {
  darkMode: boolean;
  onToggleTheme: (e?: React.MouseEvent) => void;
}) {
  const { message } = AntApp.useApp();
  const { token } = theme.useToken();
  const screens = useBreakpoint();

  const [auth, setAuth] = useState<AuthState | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<TagItem[]>([]);
  const [stats, setStats] = useState({ total: 0, pinned: 0 });
  const [typeCounts, setTypeCounts] = useState({ site: 0, software: 0 });
  const [analytics, setAnalytics] = useState<SiteAnalytics>({
    totalPv: 0,
    totalUv: 0,
    todayPv: 0,
    totalClicks: 0,
  });
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & view state (synced with URL for direct sharing)
  const [itemType, setItemType] = useState<ItemType>(() =>
    new URLSearchParams(window.location.search).get('type') === 'software' ? 'software' : 'site'
  );
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(
    () => (new URLSearchParams(window.location.search).get('q') || '').trim()
  );
  const [aiSearchMode, setAiSearchMode] = useState(() => new URLSearchParams(window.location.search).get('ai') === '1');
  const [loadFailed, setLoadFailed] = useState(false);
  const [example, setExample] = useState(0);
  useEffect(() => {
    if (!aiSearchMode || query || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setExample((i) => (i + 1) % searchExamples.length), 4200);
    return () => window.clearInterval(timer);
  }, [aiSearchMode, query]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(() => {
    const val = new URLSearchParams(window.location.search).get('category');
    return val && /^\d+$/.test(val) ? Number(val) : null;
  });
  const [selectedTag, setSelectedTag] = useState<string | null>(
    () => new URLSearchParams(window.location.search).get('tag') || null
  );
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [viewMode, setViewMode] = useState<ViewMode>(
    () => (localStorage.getItem('th_view') as ViewMode) || 'grid'
  );

  // Modals
  const [bookmarkModalOpen, setBookmarkModalOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    try {
      return localStorage.getItem('th_intro_seen') !== '1';
    } catch {
      return false;
    }
  });
  const [contentRevealed, setContentRevealed] = useState(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    try {
      return localStorage.getItem('th_intro_seen') === '1';
    } catch {
      return true;
    }
  });
  const [revealCycle, setRevealCycle] = useState(0);
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);
  const [initialUrlForModal, setInitialUrlForModal] = useState('');
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [analyticsModalOpen, setAnalyticsModalOpen] = useState(false);

  // Category creation popover
  const [catPopoverOpen, setCatPopoverOpen] = useState(false);
  const [catForm] = Form.useForm<{ name: string; icon: string }>();

  const searchInputRef = useRef<InputRef>(null);
  const searchAnchorRef = useRef<HTMLDivElement>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [allTagsOpen, setAllTagsOpen] = useState(false);

  const changeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem('th_view', mode);
  };

  // Search debounce (slightly longer for AI semantic queries to avoid redundant embedding calls)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), aiSearchMode ? 420 : 180);
    return () => clearTimeout(t);
  }, [query, aiSearchMode]);

  // Sync filters to URL
  useEffect(() => {
    const sp = new URLSearchParams();
    if (itemType === 'software') sp.set('type', 'software');
    if (aiSearchMode && debouncedQuery) sp.set('ai', '1');
    if (debouncedQuery) sp.set('q', debouncedQuery);
    if (selectedCategoryId) sp.set('category', String(selectedCategoryId));
    if (selectedTag) sp.set('tag', selectedTag);
    const qs = sp.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
  }, [itemType, aiSearchMode, debouncedQuery, selectedCategoryId, selectedTag]);

  // Keyboard shortcuts: Ctrl+K or '/' focuses search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadAuth = useCallback(async () => {
    const state = await api.getAuth();
    setAuth(state);
    return state;
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await api.getBootstrap(itemType);
      setCategories(data.categories);
      setTags(data.tags);
      setStats(data.stats);
      if (data.typeCounts) setTypeCounts(data.typeCounts);
      if (data.analytics) setAnalytics(data.analytics);
    } catch {
      // Private mode unauthenticated
    }
  }, [itemType]);

  const loadBookmarks = useCallback(async () => {
    setLoadFailed(false);
    setLoading(true);
    try {
      if (aiSearchMode && debouncedQuery) {
        const res = await api.aiSearch({
          q: debouncedQuery,
          categoryId: selectedCategoryId,
          tag: selectedTag,
          type: itemType,
        });
        setBookmarks(res.items);
      } else {
        const res = await api.getBookmarks({
          q: debouncedQuery || undefined,
          categoryId: selectedCategoryId,
          tag: selectedTag,
          type: itemType,
          sort: sortMode,
        });
        setBookmarks(res.items);
      }
    } catch {
      setBookmarks([]);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [aiSearchMode, debouncedQuery, selectedCategoryId, selectedTag, itemType, sortMode]);

  useEffect(() => {
    loadAuth().catch(() => {});
  }, [loadAuth]);

  // Record site visit once per browser session
  useEffect(() => {
    if (sessionStorage.getItem('th_hit_sent')) return;
    sessionStorage.setItem('th_hit_sent', '1');
    api
      .recordSiteHit()
      .then((res) => setAnalytics(res))
      .catch(() => {
        sessionStorage.removeItem('th_hit_sent');
      });
  }, []);

  const isAdmin = Boolean(auth?.authenticated);
  const isAuthLocked = auth !== null && !auth.publicRead && !auth.authenticated;

  useEffect(() => {
    if (isAuthLocked) {
      setLoading(false);
      return;
    }
    loadBootstrap();
  }, [isAdmin, isAuthLocked, loadBootstrap]);

  useEffect(() => {
    if (isAuthLocked) {
      setLoading(false);
      return;
    }
    loadBookmarks();
  }, [isAdmin, isAuthLocked, loadBookmarks]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadBootstrap(), loadBookmarks()]);
  }, [loadBootstrap, loadBookmarks]);

  const handleOpenAdd = (prefillUrl = '') => {
    if (!auth?.authenticated) {
      setLoginModalOpen(true);
      return;
    }
    setEditingBookmark(null);
    setInitialUrlForModal(prefillUrl);
    setBookmarkModalOpen(true);
  };

  const handleEdit = (bookmark: Bookmark) => {
    setEditingBookmark(bookmark);
    setInitialUrlForModal('');
    setBookmarkModalOpen(true);
  };

  const handleDelete = async (bookmark: Bookmark) => {
    try {
      await api.deleteBookmark(bookmark.id);
      message.success('已删除网站');
      refreshAll();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  const handleVisit = (bookmark: Bookmark) => {
    api.recordVisit(bookmark.id).catch(() => {});
    setBookmarks((prev) =>
      prev.map((b) => (b.id === bookmark.id ? { ...b, visit_count: b.visit_count + 1 } : b))
    );
    setAnalytics((prev) => ({ ...prev, totalClicks: prev.totalClicks + 1 }));
  };

  const handleCreateCategory = async (values: { name: string; icon: string }) => {
    try {
      await api.createCategory(values.name.trim(), values.icon || 'folder');
      catForm.resetFields();
      setCatPopoverOpen(false);
      message.success('分类已创建');
      loadBootstrap();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '创建分类失败');
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    try {
      await api.deleteCategory(cat.id);
      if (selectedCategoryId === cat.id) setSelectedCategoryId(null);
      message.success('分类已删除');
      refreshAll();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '删除分类失败');
    }
  };

  const handleLogout = async () => {
    await api.logout();
    const state = await loadAuth();
    message.success('已退出登录');
    if (!state.publicRead) {
      setBookmarks([]);
      setCategories([]);
      setTags([]);
    }
  };

  const clearFilters = () => {
    setQuery('');
    setSelectedCategoryId(null);
    setSelectedTag(null);
  };

  const copyText = async (text: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(successMsg);
    } catch {
      message.warning('复制失败，请手动复制地址栏链接');
    }
  };

  const isPrivateLocked = auth !== null && !auth.publicRead && !auth.authenticated;
  const hasActiveFilters = Boolean(query || selectedCategoryId || selectedTag);
  const discover = () => {
    const pool = bookmarks.filter((b) => !b.is_private);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!pick) return;
    window.open(pick.url, '_blank', 'noopener,noreferrer');
    handleVisit(pick);
  };

  const isSoftware = itemType === 'software';
  const handleItemTypeChange = (next: string) => {
    const nextType: ItemType = next === 'software' ? 'software' : 'site';
    if (nextType === itemType) return;
    setItemType(nextType);
    setSelectedCategoryId(null);
    setSelectedTag(null);
  };

  const activeSegmentValue = selectedCategoryId ? `cat-${selectedCategoryId}` : 'all';

  const handleSegmentChange = (val: string) => {
    if (val === 'all') {
      setSelectedCategoryId(null);
    } else if (val.startsWith('cat-')) {
      setSelectedCategoryId(Number(val.replace('cat-', '')));
    }
  };

  const categorySegmentOptions = [
    {
      value: 'all',
      label: (
        <Space size={6}>
          <BookOutlined />
          <span>全部</span>
          {stats.total > 0 && (
            <Text type="secondary" style={{ fontSize: 11.5, fontVariantNumeric: 'tabular-nums' }}>
              {stats.total}
            </Text>
          )}
        </Space>
      ),
    },
    ...categories.map((cat) => ({
      value: `cat-${cat.id}`,
      label: (
        <Space size={6}>
          <CategoryIcon name={cat.icon} />
          <span>{cat.name}</span>
          {cat.count > 0 && (
            <Text type="secondary" style={{ fontSize: 11.5, fontVariantNumeric: 'tabular-nums' }}>
              {cat.count}
            </Text>
          )}
        </Space>
      ),
    })),
  ];

  const newCategoryPopoverContent = (
    <div style={{ width: 240 }}>
      <Form
        form={catForm}
        layout="vertical"
        initialValues={{ icon: 'folder' }}
        onFinish={handleCreateCategory}
      >
        <Form.Item
          name="name"
          label="新建分类"
          rules={[{ required: true, message: '请输入分类名称' }]}
          style={{ marginBottom: 10 }}
        >
          <Input placeholder="例如：效率工具" autoFocus />
        </Form.Item>
        <Form.Item name="icon" label="图标" style={{ marginBottom: 12 }}>
          <Select
            options={CATEGORY_ICON_OPTIONS.map((opt) => ({
              value: opt.id,
              label: (
                <Space size={6}>
                  <CategoryIcon name={opt.id} />
                  <span>{opt.label}</span>
                </Space>
              ),
            }))}
          />
        </Form.Item>
        <Flex justify="end" gap={8}>
          <Button size="small" onClick={() => setCatPopoverOpen(false)}>
            取消
          </Button>
          <Button type="primary" size="small" htmlType="submit">
            创建
          </Button>
        </Flex>
      </Form>

      {categories.length > 0 && (
        <>
          <Divider style={{ margin: '12px 0 8px' }} />
          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
            已有分类
          </Text>
          <Flex vertical gap={4} style={{ maxHeight: 160, overflowY: 'auto' }}>
            {categories.map((cat) => (
              <Flex key={cat.id} align="center" justify="space-between" style={{ padding: '2px 0' }}>
                <Space size={6}>
                  <CategoryIcon name={cat.icon} />
                  <Text style={{ fontSize: 13 }}>{cat.name}</Text>
                </Space>
                <Popconfirm
                  title={`删除分类「${cat.name}」？`}
                  description="该分类下的网站将保留为未分类。"
                  okText="删除"
                  cancelText="取消"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => handleDeleteCategory(cat)}
                >
                  <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Flex>
            ))}
          </Flex>
        </>
      )}
    </div>
  );

  const renderBookmarkItems = (items: Bookmark[]) => {
    if (viewMode === 'list') {
      return (
        <Flex vertical gap={10}>
          {items.map((bookmark, index) => (
            <AnimatedContent key={`${revealCycle}-${bookmark.id}`} delay={280 + Math.min(index * 32, 260)}>
              <BookmarkCard
                bookmark={bookmark}
                viewMode="list"
                isAdmin={Boolean(auth?.authenticated)}
                darkMode={darkMode}
                onVisit={handleVisit}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onTagClick={(tag) => setSelectedTag(selectedTag === tag ? null : tag)}
                onCopyUrl={(url) => copyText(url, '已复制网站链接')}
              />
            </AnimatedContent>
          ))}
        </Flex>
      );
    }

    return (
      <Row gutter={[18, 18]}>
        {items.map((bookmark, index) => (
          <Col key={`${revealCycle}-${bookmark.id}`} xs={24} sm={12} lg={8} xl={6}>
            <AnimatedContent delay={300 + Math.min(index * 42, 340)}>
              <BookmarkCard
                bookmark={bookmark}
                viewMode="grid"
                isAdmin={Boolean(auth?.authenticated)}
                darkMode={darkMode}
                onVisit={handleVisit}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onTagClick={(tag) => setSelectedTag(selectedTag === tag ? null : tag)}
                onCopyUrl={(url) => copyText(url, '已复制网站链接')}
              />
            </AnimatedContent>
          </Col>
        ))}
      </Row>
    );
  };

  const handleIntroExitStart = useCallback(() => {
    setContentRevealed(true);
    setRevealCycle((c) => c + 1);
  }, []);

  const handleIntroFinish = useCallback(() => {
    try {
      localStorage.setItem('th_intro_seen', '1');
    } catch {
      // Ignore storage errors in private browsing
    }
    setShowIntro(false);
    setContentRevealed(true);
  }, []);

  const handleReplayIntro = () => {
    setContentRevealed(false);
    setShowIntro(true);
  };

  return (
    <Layout className={`curio-shell ${darkMode ? 'curio-shell-dark' : 'curio-shell-light'}`}>
      {showIntro && (
        <LogoIntroSplash
          darkMode={darkMode}
          onExitStart={handleIntroExitStart}
          onFinish={handleIntroFinish}
        />
      )}
      {isPrivateLocked ? (
        <Content
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <Result
            icon={<LockOutlined style={{ color: token.colorPrimary }} />}
            title="私密奇物志"
            subTitle="当前站点已开启私密访问模式，请登录管理员账号后查看。"
            extra={
              <Button type="primary" shape="round" size="large" onClick={() => setLoginModalOpen(true)}>
                立即登录
              </Button>
            }
          />
        </Content>
      ) : (
        <Content
          style={{
            width: '100%',
            maxWidth: 1320,
            margin: '0 auto',
            padding: screens.md ? '40px 24px 52px' : '28px 16px 104px',
          }}
        >
          {/* Editorial Hero + Command Search */}
          <Flex
            vertical
            align="center"
            style={{
              textAlign: 'center',
              maxWidth: 680,
              margin: '0 auto 24px',
            }}
          >
            <div
              className={`curio-reveal ${contentRevealed ? 'curio-reveal-in' : ''}`}
              style={{ transitionDelay: '50ms' }}
            >
              <Flex align="center" justify="center" gap={14}>
                <Tooltip title="重播 Logo 开场动效">
                  <button
                    type="button"
                    className="curio-logo-replay"
                    onClick={handleReplayIntro}
                    aria-label="重播 Logo 开场动效"
                  >
                    <img
                      src="/logo.svg"
                      alt=""
                      style={{
                        width: screens.md ? 44 : 36,
                        height: screens.md ? 44 : 36,
                        borderRadius: 12,
                        boxShadow: darkMode
                          ? '0 8px 24px -4px rgba(245, 158, 11, 0.38)'
                          : '0 8px 22px -6px rgba(217, 119, 6, 0.35)',
                        flexShrink: 0,
                      }}
                    />
                  </button>
                </Tooltip>
                <h1
                  style={{
                    margin: 0,
                    fontSize: screens.md ? 40 : 30,
                    fontWeight: 800,
                    letterSpacing: '-0.03em',
                    lineHeight: 1.18,
                  }}
                >
                  <ShinyText text="Curio · 奇物志" darkMode={darkMode} />
                </h1>
              </Flex>

              <Paragraph
                type="secondary"
                style={{
                  marginTop: 8,
                  marginBottom: 14,
                  fontSize: screens.md ? 14.5 : 13.5,
                  maxWidth: 560,
                }}
              >
                {isSoftware
                  ? '收录值得安装的桌面与客户端软件，按平台与场景随时检索。'
                  : '收录互联网角落里真正好用的工具与灵感站，随时检索。'}
              </Paragraph>

              <Flex justify="center" style={{ marginBottom: 14 }}>
                <div className={`curio-mode-switch ${darkMode ? 'curio-mode-switch-dark' : 'curio-mode-switch-light'}`}>
                  <Segmented<ItemType>
                    value={itemType}
                    onChange={handleItemTypeChange}
                    aria-label="内容类型切换"
                    options={[
                      {
                        value: 'site',
                        label: (
                          <Space size={6}>
                            <GlobalOutlined />
                            <span>网站</span>
                            {typeCounts.site > 0 && (
                              <span className="curio-num-badge">{typeCounts.site}</span>
                            )}
                          </Space>
                        ),
                      },
                      {
                        value: 'software',
                        label: (
                          <Space size={6}>
                            <AppstoreOutlined />
                            <span>软件</span>
                            {typeCounts.software > 0 && (
                              <span className="curio-num-badge">{typeCounts.software}</span>
                            )}
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              </Flex>
            </div>

            <div
              ref={searchAnchorRef}
              className={`curio-hero-search curio-reveal ${contentRevealed ? 'curio-reveal-in' : ''}`}
              style={{ width: '100%', transitionDelay: '150ms' }}
            >
              <Input
                ref={searchInputRef}
                size="large"
                allowClear
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                prefix={
                  <SearchOutlined
                    style={{ color: token.colorPrimary, fontSize: 17, marginRight: 6 }}
                  />
                }
                suffix={
                  <Space size={6}>
                    {!query && screens.sm && (
                      <Tag bordered={false} style={{ marginInlineEnd: 0, borderRadius: 999 }}>
                        Ctrl K
                      </Tag>
                    )}
                    <Tooltip
                      title={
                        aiSearchMode
                          ? '已开启 AI 语义找站（按用途/描述搜索）'
                          : '切换为 AI 语义找站（支持模糊描述）'
                      }
                    >
                      <Button
                        size="small"
                        shape="round"
                        type={aiSearchMode ? 'primary' : 'text'}
                        icon={<RobotOutlined />}
                        aria-pressed={aiSearchMode}
                        onClick={() => {
                          setAiSearchMode((v) => !v);
                          searchInputRef.current?.focus();
                        }}
                        style={{ fontSize: 12 }}
                      >
                        {screens.sm ? 'AI 找站' : 'AI'}
                      </Button>
                    </Tooltip>
                  </Space>
                }
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  aiSearchMode
                    ? query
                      ? isSoftware
                        ? '描述你想找的软件或用途...'
                        : '描述你想找的网站或用途...'
                      : searchExamples[example]
                    : isSoftware
                      ? '搜索软件、平台或标签'
                      : '搜索网站、域名或标签'
                }
              />
            </div>
          </Flex>

          {/* Horizontal Liquid Glass Sliding Lens Category Dock */}
          <div
            className={`curio-pill-dock curio-reveal ${contentRevealed ? 'curio-reveal-in' : ''}`}
            style={{
              justifyContent: screens.md ? 'center' : 'flex-start',
              transitionDelay: '230ms',
            }}
          >
            <GlassTabs
              value={activeSegmentValue}
              onChange={handleSegmentChange}
              options={categorySegmentOptions}
              label="网站分类筛选"
              darkMode={darkMode}
            />

            {auth?.authenticated && (
              <Popover
                content={newCategoryPopoverContent}
                title="管理分类"
                trigger="click"
                open={catPopoverOpen}
                onOpenChange={setCatPopoverOpen}
              >
                <Tooltip title="新建或管理分类">
                  <Button shape="circle" type="text" icon={<FolderAddOutlined />} aria-label="新建或管理分类" />
                </Tooltip>
              </Popover>
            )}
          </div>

          <Flex align="center" justify="space-between" gap={10} wrap className="curio-gallery-bar">
            <Flex align="center" gap={8} wrap>
              <h2>{hasActiveFilters ? "筛选结果" : isSoftware ? "软件收藏" : "网站收藏"}</h2>
              {bookmarks.length > 0 && <Button type="text" icon={<SwapOutlined />} onClick={discover}>随机发现</Button>}
              {tags.length > 0 && <Popover trigger="click" open={allTagsOpen} onOpenChange={setAllTagsOpen}
                content={<Flex wrap="wrap" gap={6} className="curio-tag-menu">
                  {tags.map(tag => <Button key={tag.id} size="small" shape="round" type={selectedTag === tag.name ? "primary" : "text"}
                    onClick={() => { setSelectedTag(selectedTag === tag.name ? null : tag.name); setAllTagsOpen(false); }}>#{tag.name} ({tag.count})</Button>)}
                </Flex>}>
                <Button icon={<TagOutlined />}>{selectedTag ? "#" + selectedTag : "标签"}</Button>
              </Popover>}
              {hasActiveFilters && <Button type="link" size="small" icon={<ClearOutlined />} onClick={clearFilters}>重置</Button>}
            </Flex>
            <Space size={8}>
              <Select<SortMode> value={sortMode} onChange={setSortMode} style={{ width: 112 }} disabled={aiSearchMode && !!debouncedQuery}
                options={[{ value: "newest", label: "最近添加" }, { value: "popular", label: "最常访问" }, { value: "title", label: "按名称排序" }]} />
              <Segmented<ViewMode> value={viewMode} onChange={changeViewMode} options={[{ value: "grid", icon: <AppstoreOutlined /> }, { value: "list", icon: <BarsOutlined /> }]} />
            </Space>
          </Flex>

          {/* Main Gallery Content */}
          {!contentRevealed || loading ? (
            <Row gutter={[18, 18]}>
              {Array.from({ length: 8 }).map((_, i) => (
                <Col key={i} xs={24} sm={12} lg={8} xl={6}>
                  <Card className={darkMode ? 'curio-card curio-card-dark' : 'curio-card curio-card-light'}>
                    <Skeleton active avatar paragraph={{ rows: 2 }} />
                  </Card>
                </Col>
              ))}
            </Row>
          ) : loadFailed ? (
            <Result
              status="warning"
              title={aiSearchMode && debouncedQuery ? 'AI 找站暂时不可用' : '网站列表加载失败'}
              extra={<Space>
                <Button type="primary" onClick={loadBookmarks}>重试</Button>
                {aiSearchMode && debouncedQuery && <Button onClick={() => setAiSearchMode(false)}>用关键词搜索</Button>}
              </Space>}
            />
          ) : bookmarks.length === 0 ? (
            <Card
              className={darkMode ? 'curio-card curio-card-dark' : 'curio-card curio-card-light'}
              styles={{ body: { padding: screens.md ? '56px 24px' : '40px 16px' } }}
            >
              <Flex vertical align="center" style={{ textAlign: 'center' }}>
                <img
                  src="/mascot.png"
                  alt="奇奇 Kuri"
                  style={{
                    width: 108,
                    height: 124,
                    objectFit: 'contain',
                    marginBottom: 14,
                    filter: darkMode
                      ? 'drop-shadow(0 10px 20px rgba(0,0,0,0.45))'
                      : 'drop-shadow(0 8px 16px rgba(180,83,9,0.2))',
                  }}
                />
                <Text strong style={{ fontSize: 17 }}>
                  {hasActiveFilters ? '奇奇翻遍了陈列馆，没找到匹配的藏品' : '陈列馆正虚位以待'}
                </Text>
                <Paragraph
                  type="secondary"
                  style={{ marginTop: 8, marginBottom: 22, maxWidth: 420, fontSize: 13.5 }}
                >
                  {hasActiveFilters
                    ? '换个关键词试试，或清除筛选条件浏览全部收藏。'
                    : '遇到让人眼前一亮的网站、实用工具或灵感资源时，粘贴网址一键解析收入这里，以后随时秒找。'}
                </Paragraph>
                <Space size={10} wrap>
                  {hasActiveFilters && (
                    <Button shape="round" size="large" onClick={clearFilters}>
                      查看全部
                    </Button>
                  )}
                  {query.trim() && !aiSearchMode && (
                    <Button
                      shape="round"
                      size="large"
                      icon={<RobotOutlined />}
                      onClick={() => setAiSearchMode(true)}
                    >
                      用 AI 语义找找看
                    </Button>
                  )}
                  <ClickSpark>
                    <Button
                      type="primary"
                      shape="round"
                      size="large"
                      icon={<PlusOutlined />}
                      onClick={() =>
                        handleOpenAdd(/^https?:\/\/|^\w+\.\w+/.test(query.trim()) ? query.trim() : '')
                      }
                    >
                      {query.trim() && /^https?:\/\/|^\w+\.\w+/.test(query.trim())
                        ? '直接收藏该网址'
                        : isSoftware
                          ? '收录第一个软件'
                          : '收藏第一个网站'}
                    </Button>
                  </ClickSpark>
                </Space>
              </Flex>
            </Card>
          ) : (
            renderBookmarkItems(bookmarks)
          )}
        </Content>
      )}

      <Footer
        style={{
          textAlign: 'center',
          background: 'transparent',
          padding: '24px 16px 36px',
        }}
      >
        <Flex vertical align="center" gap={6}>
          <Space split={<Divider type="vertical" />} size={6} wrap>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Curio · 奇物志
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              全站访问 {analytics.totalPv}
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              独立访客 {analytics.totalUv}
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              网址跳转 {analytics.totalClicks}
            </Text>
            {auth?.authenticated ? (
              <>
                <Button
                  type="link"
                  size="small"
                  icon={<BarChartOutlined />}
                  onClick={() => setAnalyticsModalOpen(true)}
                  style={{ paddingInline: 2, fontSize: 12 }}
                >
                  访问统计
                </Button>
                <Button
                  type="link"
                  size="small"
                  icon={<PlusOutlined />}
                  onClick={() => handleOpenAdd()}
                  style={{ paddingInline: 2, fontSize: 12 }}
                >
                  收藏网站
                </Button>
                <Button
                  type="link"
                  size="small"
                  icon={<SwapOutlined />}
                  onClick={() => setImportModalOpen(true)}
                  style={{ paddingInline: 2, fontSize: 12 }}
                >
                  导入/导出
                </Button>
                <Button
                  type="link"
                  size="small"
                  icon={<LogoutOutlined />}
                  onClick={handleLogout}
                  style={{ paddingInline: 2, fontSize: 12 }}
                >
                  退出管理
                </Button>
              </>
            ) : (
              <Button
                type="link"
                size="small"
                icon={<LockOutlined />}
                onClick={() => setLoginModalOpen(true)}
                style={{ paddingInline: 2, fontSize: 12 }}
              >
                后台管理
              </Button>
            )}
          </Space>
        </Flex>
      </Footer>

      {/* Bottom-left Draggable Mascot Companion (climbs onto search bar on search!) */}
      {!isPrivateLocked && (
        <MascotCompanion
          bookmarks={bookmarks}
          darkMode={darkMode}
          isSearching={Boolean(query.trim())}
          searchFocused={searchFocused}
          searchAnchorRef={searchAnchorRef}
          onVisit={handleVisit}
        />
      )}

      {/* Bottom-right LeiBox-inspired Gooey Floating Dock */}
      <GooeyActionDock
        darkMode={darkMode}
        isAdmin={Boolean(auth?.authenticated)}
        onToggleTheme={onToggleTheme}
        onAddBookmark={() => handleOpenAdd()}
        onOpenImportExport={() => setImportModalOpen(true)}
      />

      {/* Lazy-loaded Modals */}
      <Suspense fallback={null}>
        {bookmarkModalOpen && (
          <BookmarkModal
            open={bookmarkModalOpen}
            editing={editingBookmark}
            categories={categories}
            existingTags={tags}
            defaultCategoryId={selectedCategoryId}
            defaultItemType={itemType}
            initialUrl={initialUrlForModal}
            onClose={() => setBookmarkModalOpen(false)}
            onSaved={() => {
              message.success(
                editingBookmark
                  ? '修改已保存'
                  : isSoftware
                    ? '软件已收入奇物志'
                    : '网站已收入奇物志'
              );
              refreshAll();
            }}
          />
        )}

        {loginModalOpen && (
          <LoginModal
            open={loginModalOpen}
            onClose={() => setLoginModalOpen(false)}
            onSuccess={async () => {
              await loadAuth();
              await refreshAll();
              message.success('管理员登录成功');
            }}
          />
        )}

        {importModalOpen && (
          <ImportExportModal
            open={importModalOpen}
            onClose={() => setImportModalOpen(false)}
            onImported={() => {
              refreshAll();
            }}
          />
        )}

        {analyticsModalOpen && (
          <AnalyticsModal
            open={analyticsModalOpen}
            onClose={() => setAnalyticsModalOpen(false)}
          />
        )}
      </Suspense>
    </Layout>
  );
}

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('th_theme');
    if (saved) return saved === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
  }, [darkMode]);

  const handleToggleTheme = (e?: React.MouseEvent) => {
    const next = !darkMode;
    const applyTheme = () => {
      localStorage.setItem('th_theme', next ? 'dark' : 'light');
      document.documentElement.dataset.theme = next ? 'dark' : 'light';
      setDarkMode(next);
    };

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };

    if (
      !docWithVT.startViewTransition ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      applyTheme();
      return;
    }

    const x = e?.clientX ?? window.innerWidth - 50;
    const y = e?.clientY ?? window.innerHeight - 50;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = docWithVT.startViewTransition(() => {
      flushSync(applyTheme);
    });

    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
        },
        {
          duration: 520,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    });
  };

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: darkMode ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: '#d97706',
          colorLink: '#d97706',
          colorLinkHover: '#b45309',
          colorLinkActive: '#92400e',
          borderRadius: 12,
          colorBgLayout: darkMode ? '#0c0b0a' : '#faf8f4',
          colorBgContainer: darkMode ? '#181614' : '#ffffff',
          colorBorderSecondary: darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(28,25,23,0.08)',
        },
      }}
    >
      <AntApp>
        <CurioApp darkMode={darkMode} onToggleTheme={handleToggleTheme} />
      </AntApp>
    </ConfigProvider>
  );
}
