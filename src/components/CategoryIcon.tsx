import {
  AppstoreOutlined,
  BgColorsOutlined,
  BookOutlined,
  CodeOutlined,
  CustomerServiceOutlined,
  FolderOutlined,
  GlobalOutlined,
  PlayCircleOutlined,
  StarOutlined,
  TagOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';

export const CATEGORY_ICON_OPTIONS = [
  { id: 'folder', label: '默认' },
  { id: 'code', label: '开发' },
  { id: 'sparkles', label: 'AI' },
  { id: 'palette', label: '设计' },
  { id: 'book-open', label: '文档' },
  { id: 'zap', label: '效率' },
  { id: 'app', label: '软件' },
  { id: 'globe', label: '网站' },
  { id: 'bookmark', label: '收藏' },
  { id: 'video', label: '视频' },
  { id: 'music', label: '音频' },
] as const;

export function CategoryIcon({ name }: { name: string }) {
  switch (name) {
    case 'code':
      return <CodeOutlined />;
    case 'sparkles':
      return <StarOutlined />;
    case 'palette':
      return <BgColorsOutlined />;
    case 'book-open':
      return <BookOutlined />;
    case 'zap':
      return <ThunderboltOutlined />;
    case 'app':
      return <AppstoreOutlined />;
    case 'globe':
      return <GlobalOutlined />;
    case 'bookmark':
      return <TagOutlined />;
    case 'video':
      return <PlayCircleOutlined />;
    case 'music':
      return <CustomerServiceOutlined />;
    default:
      return <FolderOutlined />;
  }
}
