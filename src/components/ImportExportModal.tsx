import { useState } from 'react';
import { Alert, Button, Flex, Modal, Typography, Upload } from 'antd';
import { DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import { api } from '../api';

const { Paragraph } = Typography;

interface ImportExportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

export function ImportExportModal({ open, onClose, onImported }: ImportExportModalProps) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleExport = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const data = await api.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `curio-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage('备份文件已导出');
    } catch (err) {
      setError(err instanceof Error ? err.message : '导出失败');
    } finally {
      setBusy(false);
    }
  };

  const handleFileImport = async (file: File) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.html') || file.name.toLowerCase().endsWith('.htm')) {
        const res = await api.importBackup({ format: 'html', content: text });
        setMessage(`导入完成：新增 ${res.imported} 条，跳过重复 ${res.skipped} 条`);
      } else {
        const parsed = JSON.parse(text) as { bookmarks?: unknown[] } | unknown[];
        const bookmarks = Array.isArray(parsed) ? parsed : parsed.bookmarks;
        if (!Array.isArray(bookmarks)) {
          throw new Error('JSON 文件格式不正确');
        }
        const res = await api.importBackup({ format: 'json', bookmarks });
        setMessage(`导入完成：新增 ${res.imported} 条，跳过重复 ${res.skipped} 条`);
      }
      onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : '导入失败，请检查文件格式');
    } finally {
      setBusy(false);
    }
    return false;
  };

  return (
    <Modal
      open={open}
      title="数据导入与导出"
      footer={null}
      onCancel={() => {
        setMessage('');
        setError('');
        onClose();
      }}
      width={440}
    >
      <Paragraph type="secondary" style={{ fontSize: 13 }}>
        支持导出完整 JSON 备份，也支持导入本站点备份或 Chrome / Edge 导出的 HTML 书签文件。
      </Paragraph>

      {message && <Alert type="success" message={message} showIcon style={{ marginBottom: 14 }} />}
      {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 14 }} />}

      <Flex gap={12}>
        <Button
          block
          size="large"
          icon={<DownloadOutlined />}
          loading={busy}
          onClick={handleExport}
        >
          导出 JSON 备份
        </Button>

        <Upload
          accept=".json,.html,.htm"
          showUploadList={false}
          beforeUpload={handleFileImport}
          style={{ width: '100%' }}
        >
          <Button block size="large" icon={<UploadOutlined />} loading={busy}>
            导入 JSON / HTML
          </Button>
        </Upload>
      </Flex>
    </Modal>
  );
}
