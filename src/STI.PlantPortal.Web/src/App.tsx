import {
  App as AntApp,
  Avatar,
  Button,
  Card,
  Col,
  ConfigProvider,
  Empty,
  Flex,
  Form,
  Input,
  Layout,
  Result,
  Row,
  Space,
  Spin,
  Switch,
  Table,
  Typography,
  Upload,
  Modal,
  Tag,
} from 'antd'
import type { UploadFile, UploadProps } from 'antd'
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  LockOutlined,
  LogoutOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  UploadOutlined,
} from '@ant-design/icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { api, buildAssetUrl, ApiError } from './services/api'
import type {
  AdminApplication,
  AdminApplicationPayload,
  AdminSession,
  PublicApplication,
} from './types'

const sessionKey = 'sti-plant-portal-admin'
const defaultCategory = 'Other'
const appLogoSrc = '/Logo.png'

type AdminApplicationFormValues = Omit<AdminApplicationPayload, 'category'>

const emptyForm: AdminApplicationFormValues = {
  name: '',
  slug: '',
  url: '',
  description: '',
  logoPath: '',
  sortOrder: 100,
  isEnabled: true,
  openInNewTab: true,
}

function App() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#095EE7',
        },
      }}
    >
      <AntApp>
        <Shell />
      </AntApp>
    </ConfigProvider>
  )
}

function Shell() {
  const [route, setRoute] = useState(() => window.location.pathname)
  const [session, setSession] = useState<AdminSession | null>(() => readSession())
  const { message, modal } = AntApp.useApp()

  useEffect(() => {
    const onPopState = () => setRoute(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path)
    setRoute(path)
  }, [])

  const notify = useCallback(
    (content: string, tone: 'success' | 'error' | 'info' = 'info') => {
      void message[tone](content)
    },
    [message],
  )

  const saveSession = useCallback((nextSession: AdminSession | null) => {
    setSession(nextSession)
    if (nextSession) {
      window.localStorage.setItem(sessionKey, JSON.stringify(nextSession))
    } else {
      window.localStorage.removeItem(sessionKey)
    }
  }, [])

  const isAdminRoute = route === '/config' || route.startsWith('/config/')

  if (isAdminRoute && !session) {
    return <LoginPage navigate={navigate} notify={notify} saveSession={saveSession} />
  }

  if (isAdminRoute && session) {
    return (
      <AdminAppsPage
        modal={modal}
        navigate={navigate}
        notify={notify}
        saveSession={saveSession}
        session={session}
      />
    )
  }

  return <PortalPage notify={notify} />
}

function PortalPage({
  notify,
}: {
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
}) {
  const [apps, setApps] = useState<PublicApplication[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const query = ''
  const [time, setTime] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const timeString = time.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const dateString = time.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  const formattedDate = dateString.charAt(0).toUpperCase() + dateString.slice(1)

  const loadApps = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setApps(await api.getApps())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Khong the tai danh sach ung dung.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void loadApps()
    }, 0)

    return () => window.clearTimeout(timerId)
  }, [loadApps])

  const filteredApps = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    return apps.filter((app) => {
      const searchableText = `${app.name} ${app.description ?? ''}`.toLowerCase()
      return !normalizedQuery || searchableText.includes(normalizedQuery)
    })
  }, [apps, query])

  const openApp = (app: PublicApplication) => {
    const href = app.url
    if (app.openInNewTab) {
      window.open(href, '_blank', 'noopener,noreferrer')
    } else {
      window.location.href = href
    }
  }

  return (
    <Layout className="portal-layout">
      <Layout.Content className="page-container">
        <section className="portal-hero">
          <div className="hero-copy">
            <div style={{ color: '#ffffff', fontSize: '15px', fontWeight: 700, letterSpacing: '0.03em', textTransform: 'uppercase', position: 'relative', top: '-18px', marginBottom: '4px' }}>
              CÔNG TY TNHH DV&TM GIẢI PHÁP KỸ THUẬT CÔNG NGHIỆP VIỆT NAM
            </div>
            <Flex align="center" gap={20} style={{ marginBottom: 12 }} wrap>
              <a href="https://stivietnam.com/" target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center' }}>
                <div style={{ background: '#ffffff', padding: '10px 20px', borderRadius: '10px', display: 'flex', alignItems: 'center', boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)', cursor: 'pointer', transition: 'all 0.3s ease' }} className="hero-logo-btn">
                  <img alt="STI" src={appLogoSrc} style={{ height: '42px', width: 'auto', display: 'block' }} />
                </div>
              </a>
              <Typography.Title className="page-title" level={1} style={{ margin: 0, color: '#ffffff', fontWeight: 700, fontSize: '36px', lineHeight: 1.25 }}>
                Truy cập ứng dụng nhà máy
              </Typography.Title>
            </Flex>
            <Typography.Paragraph className="page-subtitle">
              Mở nhanh các phần mềm sản xuất, giám sát và báo cáo vận hành.
            </Typography.Paragraph>
          </div>

          <div className="hero-status-widget">
            <div className="status-clock">{timeString}</div>
            <div className="status-date">{formattedDate}</div>
          </div>
        </section>

        {loading ? (
          <Card className="state-card">
            <Spin tip="Đang tải ứng dụng..." />
          </Card>
        ) : null}

        {error ? (
          <Result
            extra={
              <Button
                icon={<ReloadOutlined />}
                onClick={() => {
                  notify('Đang tải lại danh sách...', 'info')
                  void loadApps()
                }}
                type="primary"
              >
                Tải lại
              </Button>
            }
            status="warning"
            title={error}
          />
        ) : null}

        {!loading && !error && filteredApps.length === 0 ? (
          <Card className="state-card">
            <Empty description="Không có ứng dụng phù hợp." />
          </Card>
        ) : null}

        {!loading && !error && filteredApps.length > 0 ? (
          <>
            <Flex align="center" className="section-heading" justify="space-between" wrap>
              <div>
                <Typography.Title level={2} style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                  <AppstoreOutlined style={{ color: 'var(--primary)' }} /> Ứng dụng
                </Typography.Title>
              </div>
            </Flex>
            <Row className="apps-grid" gutter={[24, 24]}>
              {filteredApps.map((app) => (
                <Col key={app.id} lg={8} md={12} sm={24} xl={6} xs={24}>
                  <Card className="portal-app-card" hoverable>
                    <div className="app-card-accent" />
                    <div className="app-card-main">
                      <Flex align="center" gap={12} className="app-card-header">
                        <AppLogo app={app} />
                        <Typography.Title className="app-title" level={4} style={{ margin: 0 }}>
                          {app.name}
                        </Typography.Title>
                      </Flex>
                      <Typography.Paragraph className="app-description">
                        {app.description || 'Chưa có mô tả.'}
                      </Typography.Paragraph>
                    </div>
                    <Button
                      block
                      className="launch-button"
                      icon={<ExportOutlined />}
                      onClick={() => openApp(app)}
                      size="large"
                      type="primary"
                    >
                      Mở phần mềm
                    </Button>
                  </Card>
                </Col>
              ))}
            </Row>
          </>
        ) : null}

      </Layout.Content>
      <Layout.Footer className="portal-footer">
        <Typography.Text type="secondary" style={{ fontSize: '12px' }}>
          Design by <a href="https://stivietnam.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', fontWeight: 'bold', textDecoration: 'underline' }}>STI.Automation</a> | Release Date: 02/06/2026
        </Typography.Text>
      </Layout.Footer>
    </Layout>
  )
}

function LoginPage({
  navigate,
  notify,
  saveSession,
}: {
  navigate: (path: string) => void
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
  saveSession: (session: AdminSession | null) => void
}) {
  const [loading, setLoading] = useState(false)

  const submit = async (values: { username: string; password: string }) => {
    setLoading(true)
    try {
      const session = await api.login(values.username, values.password)
      saveSession(session)
      notify('Đăng nhập thành công.', 'success')
      navigate('/config/apps')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Đăng nhập thất bại.', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout className="login-layout">
      <Card className="login-card">
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/')} type="text">
          Portal
        </Button>
        <div className="login-heading">
          <img alt="STI" className="login-logo" src={appLogoSrc} />
          <Typography.Text className="eyebrow">Admin Console</Typography.Text>
          <Typography.Title level={1}>Đăng nhập quản trị</Typography.Title>
        </div>
        <Form
          initialValues={{ username: 'admin' }}
          layout="vertical"
          onFinish={(values) => void submit(values as { username: string; password: string })}
          requiredMark={false}
        >
          <Form.Item label="Username" name="username" rules={[{ required: true }]}>
            <Input autoComplete="username" prefix={<LockOutlined />} size="large" />
          </Form.Item>
          <Form.Item label="Password" name="password" rules={[{ required: true }]}>
            <Input.Password autoComplete="current-password" size="large" />
          </Form.Item>
          <Button block htmlType="submit" loading={loading} size="large" type="primary">
            Đăng nhập
          </Button>
        </Form>
      </Card>
    </Layout>
  )
}

function AdminAppsPage({
  modal,
  navigate,
  notify,
  saveSession,
  session,
}: {
  modal: ReturnType<typeof AntApp.useApp>['modal']
  navigate: (path: string) => void
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
  saveSession: (session: AdminSession | null) => void
  session: AdminSession
}) {
  const [apps, setApps] = useState<AdminApplication[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [draggedRow, setDraggedRow] = useState<AdminApplication | null>(null)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null)
  const logoPreviewObjectUrl = useRef<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [appForm] = Form.useForm<AdminApplicationFormValues>()

  const handleApiError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (err instanceof ApiError && err.status === 401) {
        notify('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 'error')
        saveSession(null)
        navigate('/config/login')
      } else {
        notify(err instanceof Error ? err.message : fallbackMessage, 'error')
      }
    },
    [navigate, notify, saveSession],
  )

  const loadApps = useCallback(async () => {
    setLoading(true)
    try {
      setApps(await api.getAdminApps(session.token))
    } catch (err) {
      handleApiError(err, 'Không thể tải danh sách app.')
    } finally {
      setLoading(false)
    }
  }, [handleApiError, session.token])

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void loadApps()
    }, 0)

    return () => window.clearTimeout(timerId)
  }, [loadApps])

  useEffect(
    () => () => {
      if (logoPreviewObjectUrl.current) {
        URL.revokeObjectURL(logoPreviewObjectUrl.current)
      }
    },
    [],
  )

  const setSelectedLogoFile = (file: File | null) => {
    if (logoPreviewObjectUrl.current) {
      URL.revokeObjectURL(logoPreviewObjectUrl.current)
      logoPreviewObjectUrl.current = null
    }

    setLogoFile(file)

    if (file) {
      const objectUrl = URL.createObjectURL(file)
      logoPreviewObjectUrl.current = objectUrl
      setLogoPreviewUrl(objectUrl)
    } else {
      setLogoPreviewUrl(null)
    }
  }

  const resetForm = () => {
    setEditingId(null)
    setSelectedLogoFile(null)
    appForm.setFieldsValue(emptyForm)
  }

  const openCreateModal = () => {
    resetForm()
    setIsModalOpen(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    resetForm()
  }

  const editApp = (app: AdminApplication) => {
    setEditingId(app.id)
    setSelectedLogoFile(null)
    appForm.setFieldsValue(toPayload(app))
    setIsModalOpen(true)
  }

  const submitApp = async (values: AdminApplicationFormValues) => {
    const payload = normalizePayload(values)
    const validationError = validateAppForm(payload, logoFile)
    if (validationError) {
      notify(validationError, 'error')
      return
    }

    setSaving(true)
    try {
      const savedApp =
        editingId === null
          ? await api.createAdminApp(session.token, payload)
          : await api.updateAdminApp(session.token, editingId, payload)

      if (logoFile) {
        await api.uploadLogo(session.token, savedApp.id, logoFile)
      }

      notify(editingId === null ? 'Đã thêm ứng dụng.' : 'Đã cập nhật ứng dụng.', 'success')
      closeModal()
      await loadApps()
    } catch (err) {
      handleApiError(err, 'Lưu ứng dụng thất bại.')
    } finally {
      setSaving(false)
    }
  }

  const deleteApp = (app: AdminApplication) => {
    modal.confirm({
      title: `Xóa "${app.name}"?`,
      content: 'Ứng dụng sẽ bị xóa khỏi portal.',
      okText: 'Xóa',
      okButtonProps: { danger: true },
      cancelText: 'Hủy',
      onOk: async () => {
        try {
          await api.deleteAdminApp(session.token, app.id)
          notify('Đã xóa ứng dụng.', 'success')
          await loadApps()
          if (editingId === app.id) {
            closeModal()
          }
        } catch (err) {
          handleApiError(err, 'Xóa ứng dụng thất bại.')
        }
      },
    })
  }

  const toggleApp = async (app: AdminApplication) => {
    try {
      await api.updateAdminApp(session.token, app.id, {
        ...toPayload(app),
        isEnabled: !app.isEnabled,
      })
      notify(app.isEnabled ? 'Đã tắt ứng dụng.' : 'Đã bật ứng dụng.', 'success')
      await loadApps()
    } catch (err) {
      handleApiError(err, 'Cập nhật trạng thái thất bại.')
    }
  }

  const logout = async () => {
    try {
      await api.logout(session.token)
    } catch {
      // Client-side token removal still completes logout for this JWT flow.
    }
    saveSession(null)
    navigate('/config/login')
  }



  const watchedName = Form.useWatch('name', appForm) ?? ''
  const watchedLogoPath = Form.useWatch('logoPath', appForm) ?? ''
  const previewUrl = logoPreviewUrl ?? buildAssetUrl(watchedLogoPath)

  const uploadProps: UploadProps = {
    accept: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
    beforeUpload: (file) => {
      const error = validateLogoFile(file)
      if (error) {
        notify(error, 'error')
        return Upload.LIST_IGNORE
      }

      setSelectedLogoFile(file)
      return false
    },
    fileList: logoFile ? [fileToUploadFile(logoFile)] : [],
    maxCount: 1,
    onRemove: () => {
      setSelectedLogoFile(null)
      return true
    },
  }

  return (
    <Layout className="admin-layout-shell">
      <Layout.Content className="page-container">
        <Flex align="center" className="admin-topbar" gap={16} justify="space-between" wrap>
          <div className="brand-heading brand-heading-compact">
            <img alt="STI" className="brand-logo" src={appLogoSrc} />
            <div>
              <Typography.Title className="admin-title" level={1} style={{ margin: 0, fontSize: '28px', fontWeight: 700 }}>
                Quản lý ứng dụng
              </Typography.Title>
            </div>
          </div>
          <Space wrap>
            <Button icon={<AppstoreOutlined />} onClick={() => navigate('/')} size="large">
              Portal
            </Button>
            <Button danger icon={<LogoutOutlined />} onClick={logout} size="large">
              Logout
            </Button>
          </Space>
        </Flex>

        <Card
          className="admin-table-card"
          title="Danh sách ứng dụng"
          extra={
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal} size="large">
              Thêm ứng dụng
            </Button>
          }
        >
          <Table
            columns={[
              {
                title: 'App',
                dataIndex: 'name',
                render: (_, app) => (
                  <Space>
                    <AppLogo app={app} compact />
                    <div className="table-app-text">
                      <Typography.Text strong>{app.name}</Typography.Text>
                    </div>
                  </Space>
                ),
              },
              {
                title: 'URL',
                dataIndex: 'url',
                render: (url: string) => (
                  <a href={url} target="_blank" rel="noopener noreferrer" style={{ wordBreak: 'break-all', color: 'var(--primary)' }}>
                    {url}
                  </a>
                ),
              },
              {
                title: 'Status',
                dataIndex: 'isEnabled',
                width: 120,
                render: (isEnabled: boolean) => (
                  <Tag color={isEnabled ? 'success' : 'error'} style={{ minWidth: '80px', textAlign: 'center', fontWeight: 600, fontFamily: 'inherit' }}>
                    {isEnabled ? 'Active' : 'Deactive'}
                  </Tag>
                ),
              },
              {
                title: 'Actions',
                key: 'actions',
                width: 180,
                render: (_, app) => (
                  <Space size="middle">
                    <Switch
                      checked={app.isEnabled}
                      onChange={() => void toggleApp(app)}
                      size="small"
                    />
                    <Button icon={<EditOutlined />} onClick={() => editApp(app)} />
                    <Button danger icon={<DeleteOutlined />} onClick={() => deleteApp(app)} />
                  </Space>
                ),
              },
            ]}
            dataSource={apps}
            loading={loading}
            pagination={{ pageSize: 5, showTotal: (total) => `Tổng số ${total} ứng dụng` }}
            rowKey="id"
            scroll={{ x: 760 }}
            onRow={(record) => ({
              draggable: true,
              style: { cursor: 'grab' },
              onDragStart: (event) => {
                event.dataTransfer.effectAllowed = 'move'
                setDraggedRow(record)
              },
              onDragOver: (event) => {
                event.preventDefault()
              },
              onDrop: async (event) => {
                event.preventDefault()
                if (!draggedRow || draggedRow.id === record.id) return

                const oldIndex = apps.findIndex((item) => item.id === draggedRow.id)
                const newIndex = apps.findIndex((item) => item.id === record.id)

                const nextApps = [...apps]
                nextApps.splice(oldIndex, 1)
                nextApps.splice(newIndex, 0, draggedRow)

                setApps(nextApps)

                try {
                  await api.reorderApps(session.token, nextApps.map((a) => a.id))
                  notify('Đã cập nhật thứ tự hiển thị.', 'success')
                } catch (err) {
                  handleApiError(err, 'Không thể cập nhật thứ tự.')
                }
              }
            })}
          />
        </Card>

        <Modal
          title={editingId === null ? 'Thêm ứng dụng' : 'Cấu hình ứng dụng'}
          open={isModalOpen}
          onCancel={closeModal}
          footer={null}
          width={680}
          destroyOnClose
        >
          <Form
            form={appForm}
            initialValues={emptyForm}
            layout="vertical"
            onFinish={(values) => void submitApp(values)}
            requiredMark={false}
            style={{ marginTop: 16 }}
          >
            <Form.Item label="Tên ứng dụng" name="name" rules={[{ required: true, message: 'Vui lòng nhập tên ứng dụng' }]}>
              <Input size="large" />
            </Form.Item>

            <Row gutter={16} align="bottom">
              <Col flex="1">
                <Form.Item label="Đường dẫn URL" name="url" rules={[{ required: true, message: 'Vui lòng nhập URL' }, { type: 'url', message: 'URL không hợp lệ' }]}>
                  <Input size="large" placeholder="https://..." />
                </Form.Item>
              </Col>
              <Col flex="120px">
                <Form.Item name="openInNewTab" valuePropName="checked" label="Mở tab mới" style={{ display: 'flex', flexDirection: 'column' }}>
                  <Switch size="small" />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item label="Mô tả ứng dụng" name="description">
              <Input.TextArea rows={3} placeholder="Mô tả ngắn gọn về phần mềm..." />
            </Form.Item>

            <Form.Item label="Đường dẫn Logo (Tùy chọn)" name="logoPath">
              <Input size="large" placeholder="/uploads/logo.png" />
            </Form.Item>

            <div className="upload-line" style={{ border: '1px dashed #d9d9d9', padding: '16px', borderRadius: '8px', marginBottom: 24 }}>
              <Avatar className="logo-preview" shape="square" size={64} src={previewUrl || undefined} style={{ marginRight: 8 }}>
                {initials(watchedName || 'STI')}
              </Avatar>
              <Upload {...uploadProps}>
                <Button icon={<UploadOutlined />} size="large">Tải lên Logo mới</Button>
              </Upload>
            </div>

            <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
              <Space size="middle">
                <Button size="large" onClick={closeModal}>
                  Hủy
                </Button>
                <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving} size="large">
                  {editingId === null ? 'Thêm ứng dụng' : 'Lưu thay đổi'}
                </Button>
              </Space>
            </Form.Item>
          </Form>
        </Modal>
      </Layout.Content>
    </Layout>
  )
}

function AppLogo({
  app,
  compact = false,
}: {
  app: Pick<PublicApplication, 'logoPath' | 'name'>
  compact?: boolean
}) {
  const logoUrl = buildAssetUrl(app.logoPath)

  return (
    <Avatar className="app-avatar" shape="square" size={compact ? 42 : 48} src={logoUrl || undefined}>
      {initials(app.name)}
    </Avatar>
  )
}

function readSession(): AdminSession | null {
  try {
    const raw = window.localStorage.getItem(sessionKey)
    return raw ? (JSON.parse(raw) as AdminSession) : null
  } catch {
    return null
  }
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function normalizePayload(payload: AdminApplicationFormValues): AdminApplicationPayload {
  const name = payload.name.trim()
  return {
    ...payload,
    category: defaultCategory,
    name,
    slug: slugify(name),
    url: payload.url.trim(),
    description: payload.description?.trim() || null,
    logoPath: payload.logoPath?.trim() || null,
    sortOrder: Number(payload.sortOrder ?? 0),
  }
}

function toPayload(app: AdminApplication): AdminApplicationPayload {
  return {
    name: app.name,
    slug: app.slug,
    url: app.url,
    description: app.description,
    logoPath: app.logoPath,
    category: app.category,
    sortOrder: app.sortOrder,
    isEnabled: app.isEnabled,
    openInNewTab: app.openInNewTab,
  }
}

function validateAppForm(payload: AdminApplicationPayload, logoFile: File | null) {
  if (payload.name.length < 2) {
    return 'Name cần tối thiểu 2 ký tự.'
  }

  if (!payload.slug) {
    return 'Slug không hợp lệ.'
  }

  try {
    const url = new URL(payload.url)
    if (!['http:', 'https:'].includes(url.protocol)) {
      return 'Url phải là http hoặc https.'
    }
  } catch {
    return 'Url không hợp lệ.'
  }

  return logoFile ? validateLogoFile(logoFile) : null
}

function validateLogoFile(file: File) {
  const allowed = ['image/png', 'image/jpeg', 'image/webp']
  if (!allowed.includes(file.type)) {
    return 'Logo chỉ chấp nhận png, jpg, jpeg, webp.'
  }

  if (file.size > 2 * 1024 * 1024) {
    return 'Logo tối đa 2MB.'
  }

  return null
}

function fileToUploadFile(file: File): UploadFile {
  return {
    uid: `${file.name}-${file.lastModified}`,
    name: file.name,
    status: 'done',
    size: file.size,
    type: file.type,
  }
}

export default App
