import { useState } from 'react';
import { Avatar, Button, Card, Divider, Flex, Popconfirm, Space, Tag, Tooltip, Typography } from 'antd';
import {
  CheckOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  EyeOutlined,
  LockOutlined,
} from '@ant-design/icons';
import { ClickSpark } from './reactbits/ClickSpark';
import { SpotlightCard } from './reactbits/SpotlightCard';
import { getBookmarkPreview } from '../previews';
import type { Bookmark, ViewMode } from '../types';

const { Text, Paragraph } = Typography;

interface BookmarkCardProps {
  bookmark: Bookmark;
  viewMode: ViewMode;
  isAdmin: boolean;
  darkMode: boolean;
  onVisit: (bookmark: Bookmark) => void;
  onEdit: (bookmark: Bookmark) => void;
  onDelete: (bookmark: Bookmark) => void;
  onTagClick: (tag: string) => void;
  onCopyUrl: (url: string) => void;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function SiteAvatar({
  url,
  title,
  favicon,
  size = 44,
}: {
  url: string;
  title: string;
  favicon: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const letter = (title || getHostname(url) || '?').charAt(0).toUpperCase();

  return (
    <Avatar
      shape="square"
      size={size}
      src={!failed && favicon ? favicon : undefined}
      onError={() => {
        setFailed(true);
        return false;
      }}
      style={{
        flexShrink: 0,
        borderRadius: 12,
        backgroundColor: !failed && favicon ? '#ffffff' : 'rgba(217, 119, 6, 0.14)',
        color: '#b45309',
        fontWeight: 700,
        fontSize: size >= 44 ? 17 : 15,
        border: '1px solid rgba(120, 113, 108, 0.16)',
        padding: !failed && favicon ? 6 : 0,
        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)',
      }}
    >
      {letter}
    </Avatar>
  );
}

export function BookmarkCard({
  bookmark,
  viewMode,
  isAdmin,
  darkMode,
  onVisit,
  onEdit,
  onDelete,
  onTagClick,
  onCopyUrl,
}: BookmarkCardProps) {
  const [copied, setCopied] = useState(false);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const hostname = getHostname(bookmark.url);
  const preview = bookmark.is_private ? undefined : getBookmarkPreview(bookmark.url);
  const cover = [preview, bookmark.cover_image].find((src) => src && !failedImages.includes(src));
  const spotlightColor = darkMode ? 'rgba(245, 158, 11, 0.22)' : 'rgba(217, 119, 6, 0.14)';
  const cardThemeClass = darkMode ? 'curio-card curio-card-dark' : 'curio-card curio-card-light';

  const handleOpen = () => {
    onVisit(bookmark);
    window.open(bookmark.url, '_blank', 'noopener,noreferrer');
  };

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCopyUrl(bookmark.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const actionButtons = (
    <Space size={2} className="curio-card-actions" onClick={(e) => e.stopPropagation()}>
      <ClickSpark sparkSize={6} sparkRadius={14} sparkCount={6} duration={320}>
        <Tooltip title="复制链接">
          <Button
            type="text"
            size="small"
            icon={copied ? <CheckOutlined style={{ color: '#d97706' }} /> : <CopyOutlined />}
            onClick={handleCopy}
            aria-label={copied ? `已复制 ${bookmark.title} 的链接` : `复制 ${bookmark.title} 的链接`}
          />
        </Tooltip>
      </ClickSpark>
      {isAdmin && (
        <>
          <Tooltip title="编辑">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => onEdit(bookmark)}
              aria-label={`编辑 ${bookmark.title}`}
            />
          </Tooltip>
          <Popconfirm
            title="删除该网站？"
            description={`确定要移除「${bookmark.title}」吗？`}
            okText="删除"
            cancelText="取消"
            okButtonProps={{ danger: true }}
            onConfirm={() => onDelete(bookmark)}
          >
            <Tooltip title="删除">
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                aria-label={`删除 ${bookmark.title}`}
              />
            </Tooltip>
          </Popconfirm>
        </>
      )}
    </Space>
  );

  if (viewMode === 'list') {
    return (
      <SpotlightCard spotlightColor={spotlightColor}>
        <Card
          className={cardThemeClass}
          size="small"
          onClick={handleOpen}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget || e.key !== 'Enter') return;
            e.preventDefault();
            handleOpen();
          }}
          role="link"
          tabIndex={0}
          aria-label={`打开网站 ${bookmark.title}，在新标签页中打开`}
          style={{ cursor: 'pointer' }}
          styles={{ body: { padding: '14px 18px' } }}
        >
          <Flex align="center" justify="space-between" gap={14}>
            <Flex align="center" gap={14} style={{ minWidth: 0, flex: 1 }}>
              <SiteAvatar url={bookmark.url} title={bookmark.title} favicon={bookmark.favicon} size={40} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <Flex align="center" gap={6}>
                  {bookmark.is_private && (
                    <Tag color="gold" icon={<LockOutlined />} style={{ marginInlineEnd: 0 }}>
                      私密
                    </Tag>
                  )}
                  <Text strong ellipsis style={{ fontSize: 15 }}>
                    {bookmark.title}
                  </Text>
                  <Text type="secondary" ellipsis style={{ fontSize: 12 }}>
                    {hostname}
                  </Text>
                </Flex>
                {bookmark.description && (
                  <Text
                    type="secondary"
                    ellipsis
                    style={{ display: 'block', fontSize: 12.5, marginTop: 3 }}
                  >
                    {bookmark.description}
                  </Text>
                )}
              </div>
            </Flex>

            <Flex align="center" gap={10} style={{ flexShrink: 0 }}>
              <Space size={4} wrap={false} onClick={(e) => e.stopPropagation()}>
                {bookmark.category_name && (
                  <Tag bordered={false} className="curio-card-tag" style={{ cursor: 'default' }}>
                    {bookmark.category_name}
                  </Tag>
                )}
                {bookmark.tags.slice(0, 3).map((tag) => (
                  <Tag
                    key={tag}
                    className="curio-card-tag"
                    onClick={() => onTagClick(tag)}
                  >
                    #{tag}
                  </Tag>
                ))}
              </Space>
              {bookmark.visit_count > 0 && (
                <Text type="secondary" style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
                  <EyeOutlined style={{ marginRight: 4 }} />
                  {bookmark.visit_count}
                </Text>
              )}
              {actionButtons}
            </Flex>
          </Flex>
        </Card>
      </SpotlightCard>
    );
  }

  return (
    <SpotlightCard spotlightColor={spotlightColor} style={{ height: '100%' }}>
      <Card
        className={cardThemeClass}
        onClick={handleOpen}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget || e.key !== 'Enter') return;
          e.preventDefault();
          handleOpen();
        }}
        role="link"
        tabIndex={0}
        aria-label={`打开网站 ${bookmark.title}，在新标签页中打开`}
        style={{ height: '100%', display: 'flex', flexDirection: 'column', cursor: 'pointer', overflow: 'hidden' }}
        cover={cover ? (
          <div className="curio-card-cover-wrap">
            <img key={cover} src={cover} alt="" width={640} height={360} loading="lazy" decoding="async" referrerPolicy="no-referrer"
              onError={() => setFailedImages(prev => [...prev, cover])} className="curio-card-cover-img" />
          </div>
        ) : null}
        styles={{
          body: {
            padding: '14px 16px 14px',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          },
        }}
      >
        <div>
          <Flex align="flex-start" justify="space-between" gap={8}>
            <Flex align="center" gap={12} style={{ minWidth: 0, flex: 1 }}>
              <SiteAvatar url={bookmark.url} title={bookmark.title} favicon={bookmark.favicon} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <Flex align="center" gap={6}>
                  {bookmark.is_private && (
                    <Tag color="gold" icon={<LockOutlined />} style={{ marginInlineEnd: 0 }}>
                      私密
                    </Tag>
                  )}
                  <Text strong ellipsis style={{ fontSize: 15.5 }}>
                    {bookmark.title}
                  </Text>
                </Flex>
                <Space size={4} style={{ marginTop: 2 }}>
                  <Text type="secondary" ellipsis style={{ fontSize: 12 }}>
                    {hostname}
                  </Text>
                  <ExportOutlined style={{ fontSize: 10, opacity: 0.45 }} />
                </Space>
              </div>
            </Flex>
            {actionButtons}
          </Flex>

          {bookmark.description && (
            <Paragraph
              type="secondary"
              ellipsis={{ rows: 2 }}
              style={{
                color: darkMode ? '#c9c3bb' : '#625d57',
                marginTop: 10,
                marginBottom: 0,
                fontSize: 13.5,
                lineHeight: 1.55,
              }}
            >
              {bookmark.description}
            </Paragraph>
          )}
        </div>

        <div>
          <Divider style={{ margin: '12px 0 8px' }} />
          <Flex align="center" justify="space-between" gap={8}>
            <Space size={[6, 6]} wrap onClick={(e) => e.stopPropagation()}>
              {bookmark.category_name && (
                <Tag
                  bordered={false}
                  className="curio-card-tag"
                  style={{ cursor: 'default' }}
                >
                  {bookmark.category_name}
                </Tag>
              )}
              {typeof bookmark.ai_score === 'number' && (
                <Tag color="gold" bordered={false} className="curio-card-tag" style={{ cursor: 'default' }}>
                  AI {bookmark.ai_score}%
                </Tag>
              )}
              {bookmark.tags.slice(0, 3).map((tag) => (
                <Tag
                  key={tag}
                  className="curio-card-tag"
                  onClick={() => onTagClick(tag)}
                >
                  #{tag}
                </Tag>
              ))}
            </Space>

            {bookmark.visit_count > 0 && (
              <Text type="secondary" style={{ fontSize: 12, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                <EyeOutlined style={{ marginRight: 4 }} />
                {bookmark.visit_count}
              </Text>
            )}
          </Flex>
        </div>
      </Card>
    </SpotlightCard>
  );
}
