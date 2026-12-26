import { useEffect, useState } from 'react';
import { Alert, Button, Form, Input, Modal, Segmented, Select, Space, Switch } from 'antd';
import { AppstoreOutlined, GlobalOutlined, LockOutlined, RobotOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { api } from '../api';
import type { Bookmark, Category, ItemType, TagItem } from '../types';

interface BookmarkModalProps {
  open: boolean;
  editing: Bookmark | null;
  categories: Category[];
  existingTags: TagItem[];
  defaultCategoryId?: number | null;
  defaultItemType?: ItemType;
  initialUrl?: string;
  onClose: () => void;
  onSaved: () => void;
}

interface FormValues {
  url: string;
  title: string;
  description: string;
  favicon: string;
  cover_image: string;
  category_id?: number;
  item_type: ItemType;
  is_private: boolean;
  tags: string[];
}

export function BookmarkModal({
  open,
  editing,
  categories,
  existingTags,
  defaultCategoryId,
  defaultItemType = 'site',
  initialUrl,
  onClose,
  onSaved,
}: BookmarkModalProps) {
  const [form] = Form.useForm<FormValues>();
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [enrichingAi, setEnrichingAi] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const coverUrl = Form.useWatch('cover_image', form);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      form.setFieldsValue({
        url: editing.url,
        title: editing.title,
        description: editing.description,
        favicon: editing.favicon,
        cover_image: editing.cover_image,
        category_id: editing.category_id ?? undefined,
        item_type: editing.item_type || 'site',
        is_private: editing.is_private,
        tags: editing.tags,
      });
    } else {
      form.setFieldsValue({
        url: initialUrl || '',
        title: '',
        description: '',
        favicon: '',
        cover_image: '',
        category_id: defaultCategoryId ?? categories[0]?.id,
        item_type: defaultItemType,
        is_private: false,
        tags: [],
      });
    }
  }, [open, editing, defaultCategoryId, defaultItemType, initialUrl, categories, form]);

  const handleFetchMeta = async (overrideUrl?: string) => {
    const raw = (overrideUrl ?? form.getFieldValue('url') ?? '').trim();
    if (!raw) return;
    setFetchingMeta(true);
    setError('');
    try {
      const meta = await api.fetchMeta(raw);
      const currentTitle = (form.getFieldValue('title') || '').trim();
      const currentDesc = (form.getFieldValue('description') || '').trim();
      const currentCover = (form.getFieldValue('cover_image') || '').trim();
      form.setFieldsValue({
        url: meta.url,
        title: !currentTitle || !editing ? meta.title : currentTitle,
        description: !currentDesc || !editing ? meta.description : currentDesc,
        favicon: meta.favicon,
        cover_image: !currentCover || !editing ? meta.coverImage : currentCover,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '抓取网站信息失败');
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleAiEnrich = async () => {
    const raw = (form.getFieldValue('url') ?? '').trim();
    if (!raw) return;
    setEnrichingAi(true);
    setError('');
    try {
      const res = await api.aiEnrich({
        url: raw,
        title: (form.getFieldValue('title') || '').trim(),
        description: (form.getFieldValue('description') || '').trim(),
      });
      const existingTagsList = form.getFieldValue('tags') || [];
      const mergedTags = Array.from(new Set([...existingTagsList, ...res.tags]));
      form.setFieldsValue({
        url: res.url,
        title: res.title,
        description: res.description,
        favicon: res.favicon,
        cover_image: (form.getFieldValue('cover_image') || '').trim() || res.coverImage,
        category_id: res.categoryId ?? form.getFieldValue('category_id'),
        tags: mergedTags,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI 总结失败，请稍后重试');
    } finally {
      setEnrichingAi(false);
    }
  };

  const handleFinish = async (values: FormValues) => {
    setSaving(true);
    setError('');
    try {
      const payload = {
        url: values.url.trim(),
        title: (values.title || '').trim(),
        description: (values.description || '').trim(),
        note: '',
        favicon: (values.favicon || '').trim(),
        cover_image: (values.cover_image || '').trim(),
        category_id: values.category_id ?? null,
        item_type: values.item_type || defaultItemType,
        is_pinned: false,
        is_private: Boolean(values.is_private),
        tags: (values.tags || []).map((t) => t.trim().replace(/^#/, '')).filter(Boolean),
      };
      if (editing) {
        await api.updateBookmark(editing.id, payload);
      } else {
        await api.createBookmark(payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={editing ? '编辑收藏' : defaultItemType === 'software' ? '收录新软件' : '收藏新网站'}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText={editing ? '保存修改' : '确认收藏'}
      cancelText="取消"
      confirmLoading={saving}
      destroyOnHidden
      width={540}
    >
      {error && (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      )}

      <Form form={form} layout="vertical" onFinish={handleFinish}>
        <Form.Item label="类型" name="item_type" style={{ marginBottom: 14 }}>
          <Segmented<ItemType>
            options={[
              {
                value: 'site',
                label: (
                  <Space size={5}>
                    <GlobalOutlined />
                    <span>网站</span>
                  </Space>
                ),
              },
              {
                value: 'software',
                label: (
                  <Space size={5}>
                    <AppstoreOutlined />
                    <span>软件</span>
                  </Space>
                ),
              },
            ]}
          />
        </Form.Item>

        <Form.Item label="网站链接" required style={{ marginBottom: 16 }}>
          <Space.Compact className="bookmark-url-actions" style={{ width: '100%' }}>
            <Form.Item
              name="url"
              noStyle
              rules={[{ required: true, message: '请填写网站链接' }]}
            >
              <Input
                placeholder="https://example.com"
                autoFocus
                onBlur={(e) => {
                  if (!editing && e.target.value.trim() && !form.getFieldValue('title')) {
                    handleFetchMeta(e.target.value);
                  }
                }}
              />
            </Form.Item>
            <Button
              icon={<ThunderboltOutlined />}
              loading={fetchingMeta}
              onClick={() => handleFetchMeta()}
            >
              自动解析
            </Button>
            <Button
              type="primary"
              ghost
              icon={<RobotOutlined />}
              loading={enrichingAi}
              onClick={handleAiEnrich}
            >
              AI 总结
            </Button>
          </Space.Compact>
        </Form.Item>

        <Form.Item name="favicon" hidden>
          <Input />
        </Form.Item>

        <Form.Item label="网站名称" name="title">
          <Input placeholder="留空则默认使用域名" />
        </Form.Item>

        <Form.Item label="网站简介" name="description">
          <Input.TextArea rows={2} placeholder="自动抓取或手动补充的简介..." />
        </Form.Item>

        <Form.Item label="封面预览图（自动抓取 og:image）" name="cover_image">
          <Input placeholder="留空则不显示封面，点击自动解析可自动获取" allowClear />
        </Form.Item>

        {coverUrl && (
          <div style={{ marginTop: -8, marginBottom: 16 }}>
            <img
              src={coverUrl}
              alt="封面预览"
              style={{
                width: '100%',
                height: 112,
                objectFit: 'cover',
                borderRadius: 10,
                border: '1px solid rgba(128, 128, 128, 0.16)',
              }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
        )}

        <Form.Item label="分类" name="category_id">
          <Select
            allowClear
            placeholder="选择分类（可留空）"
            options={categories.map((cat) => ({ value: cat.id, label: cat.name }))}
          />
        </Form.Item>

        <Form.Item label="标签" name="tags">
          <Select
            mode="tags"
            tokenSeparators={[',', '，']}
            placeholder="输入标签后按回车，或从已有标签中选择"
            options={existingTags.map((t) => ({ value: t.name, label: `#${t.name}` }))}
          />
        </Form.Item>

        <Form.Item name="is_private" valuePropName="checked" style={{ marginBottom: 0 }}>
          <Switch
            checkedChildren={
              <Space size={4}>
                <LockOutlined />
                仅自己可见
              </Space>
            }
            unCheckedChildren="公开给朋友"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
