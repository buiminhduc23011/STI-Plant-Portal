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
  InputNumber,
  Layout,
  Result,
  Row,
  Segmented,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Typography,
  Upload,
  theme,
} from 'antd'
import type { UploadFile, UploadProps } from 'antd'
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  LockOutlined,
  LogoutOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  UploadOutlined,
} from '@ant-design/icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { API_BASE_URL, api, buildAssetUrl } from './services/api'
import type {
  AdminApplication,
  AdminApplicationPayload,
  AdminSession,
  Category,
  PublicApplication,
} from './types'

const primaryColor = '#0b7285'
const categories: Category[] = ['All', 'SCADA', 'AGV', 'MES', 'Camera', 'PLC', 'Report', 'Other']
const appCategories = categories.filter((category) => category !== 'All') as Exclude<Category, 'All'>[]
const sessionKey = 'sti-plant-portal-admin'

const emptyForm: AdminApplicationPayload = {
  name: '',
  slug: '',
  url: '',
  description: '',
  logoPath: '',
  category: 'Other',
  sortOrder: 100,
  isEnabled: true,
  openInNewTab: true,
}

function App() {
  return (
    <ConfigProvider
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: {
          colorPrimary: primaryColor,
          borderRadius: 8,
          colorBgLayout: '#f3f7fb',
          colorText: '#172033',
          fontFamily:
            'Aptos, "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        },
        components: {
          Button: {
            controlHeight: 42,
            fontWeight: 700,
            primaryShadow: '0 8px 20px rgba(11, 114, 133, 0.18)',
          },
          Card: {
            borderRadiusLG: 8,
          },
          Input: {
            controlHeight: 42,
          },
          Select: {
            controlHeight: 42,
          },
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

  const isAdminRoute = route === '/admin' || route.startsWith('/admin/')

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

  return <PortalPage navigate={navigate} notify={notify} />
}

function PortalPage({
  navigate,
  notify,
}: {
  navigate: (path: string) => void
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
}) {
  const [apps, setApps] = useState<PublicApplication[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<Category>('All')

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
      const matchesCategory = selectedCategory === 'All' || app.category === selectedCategory
      const searchableText = `${app.name} ${app.description ?? ''}`.toLowerCase()
      return matchesCategory && (!normalizedQuery || searchableText.includes(normalizedQuery))
    })
  }, [apps, query, selectedCategory])

  const openApp = (app: PublicApplication) => {
    const href = `${API_BASE_URL}/go/${encodeURIComponent(app.slug)}`
    if (app.openInNewTab) {
      window.open(href, '_blank', 'noopener,noreferrer')
    } else {
      window.location.href = href
    }
  }

  return (
    <Layout className="portal-layout">
      <Layout.Content className="page-container">
        <Flex align="flex-start" className="hero-bar" gap={24} justify="space-between" wrap>
          <div>
            <Typography.Text className="eyebrow">Factory Access Hub</Typography.Text>
            <Typography.Title className="page-title" level={1}>
              STI Plant Portal
            </Typography.Title>
            <Typography.Paragraph className="page-subtitle">
              Một điểm truy cập cho SCADA, AGV, MES, Camera, PLC và báo cáo sản xuất.
            </Typography.Paragraph>
          </div>
          <Button icon={<LockOutlined />} onClick={() => navigate('/admin/apps')} size="large">
            Admin
          </Button>
        </Flex>

        <Card className="filter-card" styles={{ body: { padding: 16 } }}>
          <Flex align="center" gap={16} justify="space-between" wrap>
            <Input
              allowClear
              className="search-input"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm theo tên hoặc mô tả"
              prefix={<SearchOutlined />}
              size="large"
              value={query}
            />
            <Segmented
              block
              className="category-segmented"
              onChange={(value) => setSelectedCategory(value as Category)}
              options={categories}
              size="large"
              value={selectedCategory}
            />
          </Flex>
        </Card>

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
          <Row gutter={[20, 20]}>
            {filteredApps.map((app) => (
              <Col key={app.id} lg={8} md={12} sm={24} xl={6} xs={24}>
                <Card className="portal-app-card" hoverable>
                  <Flex className="card-topline" justify="space-between">
                    <AppLogo app={app} />
                    <Tag className="category-tag" color="processing">
                      {app.category}
                    </Tag>
                  </Flex>
                  <Typography.Title className="app-title" level={4}>
                    {app.name}
                  </Typography.Title>
                  <Typography.Paragraph className="app-description">
                    {app.description || 'Chưa có mô tả.'}
                  </Typography.Paragraph>
                  <Button
                    block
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
        ) : null}
      </Layout.Content>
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
      navigate('/admin/apps')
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
          <Typography.Text className="eyebrow">Admin Console</Typography.Text>
          <Typography.Title level={1}>STI Plant Portal</Typography.Title>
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
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null)
  const logoPreviewObjectUrl = useRef<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [appForm] = Form.useForm<AdminApplicationPayload>()
  const [passwordForm] = Form.useForm<{ currentPassword: string; newPassword: string }>()

  const loadApps = useCallback(async () => {
    setLoading(true)
    try {
      setApps(await api.getAdminApps(session.token))
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể tải danh sách app.', 'error')
    } finally {
      setLoading(false)
    }
  }, [notify, session.token])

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

  const editApp = (app: AdminApplication) => {
    setEditingId(app.id)
    setSelectedLogoFile(null)
    appForm.setFieldsValue(toPayload(app))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const submitApp = async (values: AdminApplicationPayload) => {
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
      resetForm()
      await loadApps()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lưu ứng dụng thất bại.', 'error')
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
        await api.deleteAdminApp(session.token, app.id)
        notify('Đã xóa ứng dụng.', 'success')
        await loadApps()
        if (editingId === app.id) {
          resetForm()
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
      notify(err instanceof Error ? err.message : 'Cập nhật trạng thái thất bại.', 'error')
    }
  }

  const logout = async () => {
    try {
      await api.logout(session.token)
    } catch {
      // Client-side token removal still completes logout for this JWT flow.
    }
    saveSession(null)
    navigate('/admin/login')
  }

  const changePassword = async (values: { currentPassword: string; newPassword: string }) => {
    try {
      await api.changePassword(session.token, values.currentPassword, values.newPassword)
      saveSession({ ...session, mustChangePassword: false })
      passwordForm.resetFields()
      notify('Đã đổi mật khẩu.', 'success')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại.', 'error')
    }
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
        <Flex align="flex-start" className="admin-topbar" gap={16} justify="space-between" wrap>
          <div>
            <Typography.Text className="eyebrow">Admin Console</Typography.Text>
            <Typography.Title className="admin-title" level={1}>
              Quản lý ứng dụng
            </Typography.Title>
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

        {session.mustChangePassword ? (
          <Card className="password-card">
            <Form
              form={passwordForm}
              layout="inline"
              onFinish={(values) => void changePassword(values)}
              requiredMark={false}
            >
              <Typography.Text strong>Admin mặc định cần đổi mật khẩu.</Typography.Text>
              <Form.Item name="currentPassword" rules={[{ required: true }]}>
                <Input.Password placeholder="Mật khẩu hiện tại" />
              </Form.Item>
              <Form.Item
                name="newPassword"
                rules={[{ min: 8, message: 'Tối thiểu 8 ký tự.' }, { required: true }]}
              >
                <Input.Password placeholder="Mật khẩu mới" />
              </Form.Item>
              <Button htmlType="submit" icon={<SaveOutlined />} type="primary">
                Đổi mật khẩu
              </Button>
            </Form>
          </Card>
        ) : null}

        <Row align="top" gutter={[20, 20]}>
          <Col lg={9} md={24} xs={24}>
            <Card
              className="admin-form-card"
              extra={
                editingId !== null ? (
                  <Button icon={<PlusOutlined />} onClick={resetForm} type="link">
                    Tạo mới
                  </Button>
                ) : null
              }
              title={editingId === null ? 'Thêm ứng dụng' : 'Sửa ứng dụng'}
            >
              <Form
                form={appForm}
                initialValues={emptyForm}
                layout="vertical"
                onFinish={(values) => void submitApp(values)}
                requiredMark={false}
              >
                <Row gutter={12}>
                  <Col sm={12} xs={24}>
                    <Form.Item label="Name" name="name" rules={[{ required: true }]}>
                      <Input
                        onChange={(event) => {
                          if (!appForm.getFieldValue('slug')) {
                            appForm.setFieldValue('slug', slugify(event.target.value))
                          }
                        }}
                      />
                    </Form.Item>
                  </Col>
                  <Col sm={12} xs={24}>
                    <Form.Item
                      label="Slug"
                      name="slug"
                      rules={[
                        { required: true },
                        {
                          pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                          message: 'Chỉ dùng chữ thường, số và dấu gạch ngang.',
                        },
                      ]}
                    >
                      <Input onChange={(event) => appForm.setFieldValue('slug', slugify(event.target.value))} />
                    </Form.Item>
                  </Col>
                </Row>

                <Form.Item label="Url" name="url" rules={[{ required: true }, { type: 'url' }]}>
                  <Input placeholder="https://..." />
                </Form.Item>

                <Row gutter={12}>
                  <Col sm={12} xs={24}>
                    <Form.Item label="Category" name="category" rules={[{ required: true }]}>
                      <Select options={appCategories.map((value) => ({ value, label: value }))} />
                    </Form.Item>
                  </Col>
                  <Col sm={12} xs={24}>
                    <Form.Item label="SortOrder" name="sortOrder">
                      <InputNumber className="full-width" min={0} />
                    </Form.Item>
                  </Col>
                </Row>

                <Form.Item label="Description" name="description">
                  <Input.TextArea rows={4} />
                </Form.Item>
                <Form.Item label="LogoPath" name="logoPath">
                  <Input placeholder="/uploads/logo.png" />
                </Form.Item>

                <div className="upload-line">
                  <Avatar className="logo-preview" shape="square" size={72} src={previewUrl || undefined}>
                    {initials(watchedName || 'STI')}
                  </Avatar>
                  <Upload {...uploadProps}>
                    <Button icon={<UploadOutlined />}>Upload logo</Button>
                  </Upload>
                </div>

                <Flex className="switch-line" gap={24} wrap>
                  <Form.Item label="IsEnabled" name="isEnabled" valuePropName="checked">
                    <Switch checkedChildren={<EyeOutlined />} unCheckedChildren={<EyeInvisibleOutlined />} />
                  </Form.Item>
                  <Form.Item label="OpenInNewTab" name="openInNewTab" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                </Flex>

                <Button block htmlType="submit" icon={<SaveOutlined />} loading={saving} size="large" type="primary">
                  {editingId === null ? 'Thêm app' : 'Lưu thay đổi'}
                </Button>
              </Form>
            </Card>
          </Col>

          <Col lg={15} md={24} xs={24}>
            <Card className="admin-table-card" title="Danh sách app">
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
                          <Typography.Text type="secondary">{app.slug}</Typography.Text>
                        </div>
                      </Space>
                    ),
                  },
                  {
                    title: 'Category',
                    dataIndex: 'category',
                    render: (category: string) => <Tag color="processing">{category}</Tag>,
                  },
                  { title: 'Sort', dataIndex: 'sortOrder', width: 80 },
                  {
                    title: 'Status',
                    dataIndex: 'isEnabled',
                    render: (_, app) => (
                      <Switch
                        checked={app.isEnabled}
                        checkedChildren="On"
                        onChange={() => void toggleApp(app)}
                        unCheckedChildren="Off"
                      />
                    ),
                  },
                  {
                    title: 'Actions',
                    key: 'actions',
                    width: 116,
                    render: (_, app) => (
                      <Space>
                        <Button icon={<EditOutlined />} onClick={() => editApp(app)} />
                        <Button danger icon={<DeleteOutlined />} onClick={() => deleteApp(app)} />
                      </Space>
                    ),
                  },
                ]}
                dataSource={apps}
                loading={loading}
                pagination={{ pageSize: 8, hideOnSinglePage: true }}
                rowKey="id"
                scroll={{ x: 760 }}
              />
            </Card>
          </Col>
        </Row>
      </Layout.Content>
    </Layout>
  )
}

function AppLogo({
  app,
  compact = false,
}: {
  app: Pick<PublicApplication, 'category' | 'logoPath' | 'name'>
  compact?: boolean
}) {
  const logoUrl = buildAssetUrl(app.logoPath)

  return (
    <Avatar
      className={`app-avatar category-${app.category.toLowerCase()}`}
      shape="square"
      size={compact ? 42 : 64}
      src={logoUrl || undefined}
    >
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

function normalizePayload(payload: AdminApplicationPayload): AdminApplicationPayload {
  return {
    ...payload,
    name: payload.name.trim(),
    slug: slugify(payload.slug),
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
