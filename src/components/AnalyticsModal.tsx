import { useEffect, useState } from 'react';
import { Card, Col, Empty, Flex, Modal, Row, Skeleton, Space, Statistic, Tag, Typography } from 'antd';
import { BarChartOutlined, EyeOutlined, GlobalOutlined, MobileOutlined } from '@ant-design/icons';
import { api } from '../api';
import type { AnalyticsSummary } from '../types';

const { Text } = Typography;

interface AnalyticsModalProps {
  open: boolean;
  onClose: () => void;
}

function formatUtcToLocal(utcStr: string): string {
  const iso = utcStr.includes('T') ? utcStr : `${utcStr.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return utcStr;
  return d.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AnalyticsModal({ open, onClose }: AnalyticsModalProps) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AnalyticsSummary | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api
      .getAnalyticsSummary()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [open]);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={680}
      title={
        <Space>
          <BarChartOutlined style={{ color: '#d97706' }} />
          <span>全站访客与跳转统计</span>
        </Space>
      }
    >
      {loading || !data ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : (
        <Flex vertical gap={16} style={{ marginTop: 8 }}>
          <Row gutter={[12, 12]}>
            <Col xs={12} sm={6}>
              <Card size="small">
                <Statistic title="总访问 (PV)" value={data.overview.totalPv} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small">
                <Statistic title="独立访客 (UV)" value={data.overview.totalUv} />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small">
                <Statistic
                  title="今日访问 / UV"
                  value={data.overview.todayPv}
                  suffix={`/ ${data.overview.todayUv}`}
                />
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card size="small">
                <Statistic title="网址累计跳转" value={data.overview.totalClicks} />
              </Card>
            </Col>
          </Row>

          <Row gutter={[12, 12]}>
            <Col xs={24} sm={12}>
              <Card
                size="small"
                title={
                  <Space size={6}>
                    <GlobalOutlined />
                    <span>访客地区</span>
                  </Space>
                }
              >
                {data.countries.length === 0 ? (
                  <Text type="secondary">暂无记录</Text>
                ) : (
                  <Flex wrap="wrap" gap={6}>
                    {data.countries.map((item) => (
                      <Tag key={item.name} style={{ borderRadius: 999, marginInlineEnd: 0 }}>
                        {item.name} · {item.count}
                      </Tag>
                    ))}
                  </Flex>
                )}
              </Card>
            </Col>

            <Col xs={24} sm={12}>
              <Card
                size="small"
                title={
                  <Space size={6}>
                    <MobileOutlined />
                    <span>访问设备</span>
                  </Space>
                }
              >
                {data.devices.length === 0 ? (
                  <Text type="secondary">暂无记录</Text>
                ) : (
                  <Flex wrap="wrap" gap={6}>
                    {data.devices.map((item) => (
                      <Tag key={item.name} style={{ borderRadius: 999, marginInlineEnd: 0 }}>
                        {item.name} · {item.count}
                      </Tag>
                    ))}
                  </Flex>
                )}
              </Card>
            </Col>
          </Row>

          <Row gutter={[12, 12]}>
            <Col xs={24} sm={12}>
              <Card
                size="small"
                title={
                  <Space size={6}>
                    <EyeOutlined />
                    <span>最常访问网址 Top 10</span>
                  </Space>
                }
              >
                {data.topBookmarks.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无跳转记录" />
                ) : (
                  <Flex vertical gap={8} style={{ maxHeight: 220, overflowY: 'auto' }}>
                    {data.topBookmarks.map((b, idx) => (
                      <Flex key={b.id} justify="space-between" align="center" gap={8}>
                        <Text ellipsis style={{ fontSize: 13 }}>
                          {idx + 1}. {b.title}
                        </Text>
                        <Tag color="gold" bordered={false} style={{ marginInlineEnd: 0 }}>
                          {b.visit_count} 次
                        </Tag>
                      </Flex>
                    ))}
                  </Flex>
                )}
              </Card>
            </Col>

            <Col xs={24} sm={12}>
              <Card size="small" title="最近访客记录">
                {data.recentVisits.length === 0 ? (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无访客记录" />
                ) : (
                  <Flex vertical gap={8} style={{ maxHeight: 220, overflowY: 'auto' }}>
                    {data.recentVisits.map((v) => {
                      const place = [v.country, v.city].filter(Boolean).join(' · ') || '未知地区';
                      return (
                        <Flex key={v.id} justify="space-between" align="center" gap={8}>
                          <Text ellipsis style={{ fontSize: 12.5 }}>
                            {place} · {v.device} / {v.browser}
                          </Text>
                          <Text type="secondary" style={{ fontSize: 11.5, flexShrink: 0 }}>
                            {formatUtcToLocal(v.created_at)}
                          </Text>
                        </Flex>
                      );
                    })}
                  </Flex>
                )}
              </Card>
            </Col>
          </Row>
        </Flex>
      )}
    </Modal>
  );
}
