import { useState } from 'react';
import { Alert, Avatar, Flex, Form, Input, Modal, Typography } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { api } from '../api';

const { Paragraph } = Typography;

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function LoginModal({ open, onClose, onSuccess }: LoginModalProps) {
  const [form] = Form.useForm<{ password: string }>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFinish = async (values: { password: string }) => {
    setLoading(true);
    setError('');
    try {
      await api.login(values.password);
      form.resetFields();
      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      title={
        <Flex align="center" gap={10}>
          <img
            src="/mascot.png"
            alt="奇奇 Kuri"
            style={{ width: 32, height: 36, objectFit: 'contain' }}
          />
          <span>奇物志 · 后台管理</span>
        </Flex>
      }
      okText="登录"
      cancelText="取消"
      confirmLoading={loading}
      onOk={() => form.submit()}
      onCancel={() => {
        setError('');
        onClose();
      }}
      destroyOnHidden
      width={380}
    >
      <Paragraph type="secondary" style={{ fontSize: 13 }}>
        登录后即可新增、编辑、删除网站与管理分类。
      </Paragraph>

      {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 14 }} />}

      <Form form={form} onFinish={handleFinish}>
        <Form.Item
          name="password"
          rules={[{ required: true, message: '请输入管理员密码' }]}
          style={{ marginBottom: 0 }}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="请输入管理员密码"
            autoFocus
            size="large"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
