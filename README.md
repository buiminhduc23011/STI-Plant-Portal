# STI Plant Portal

STI Plant Portal là web portal nội bộ cho nhà máy: user mở một link trung tâm để truy cập SCADA, AGV, MES, Camera, PLC, Report và các hệ thống khác. Admin quản lý danh sách app, trạng thái bật/tắt, category, sort order và logo qua trang quản trị.

## Tech Stack

- Backend: ASP.NET Core Web API (`net8.0`)
- Frontend: React + Vite + TypeScript + Ant Design
- Database: SQLite
- ORM: Entity Framework Core
- Auth admin: JWT
- Upload: `src/STI.PlantPortal.Api/wwwroot/uploads`

## Chạy Backend

```powershell
cd src/STI.PlantPortal.Api
dotnet restore
dotnet run --urls http://localhost:5280
```

Khi chạy lần đầu, backend tự tạo SQLite database `plantportal.db`, bảng `Applications`, bảng `Users`, admin mặc định và 6 app mẫu.

Swagger dev: `http://localhost:5280/swagger`

## Chạy Frontend

```powershell
cd src/STI.PlantPortal.Web
npm install
$env:VITE_API_BASE_URL="http://localhost:5280"
npm run dev
```

Frontend mặc định chạy tại `http://localhost:5173`.

## Tài Khoản Admin Mặc Định

- Username: `admin`
- Password: `admin123`
- Role: `Admin`
- `MustChangePassword`: `true`

Vào `http://localhost:5173/admin/login`, đăng nhập và đổi mật khẩu mặc định.

## API Chính

Public:

- `GET /api/apps`
- `GET /api/apps/{id}`
- `GET /go/{slug}`

Admin:

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/admin/apps`
- `GET /api/admin/apps/{id}`
- `POST /api/admin/apps`
- `PUT /api/admin/apps/{id}`
- `DELETE /api/admin/apps/{id}`
- `POST /api/admin/apps/{id}/upload-logo`
- `POST /api/admin/change-password`

## Cấu Hình

Backend config nằm trong `src/STI.PlantPortal.Api/appsettings.json`:

- `ConnectionStrings:DefaultConnection`: đường dẫn SQLite.
- `Jwt:Key`: đổi key này khi deploy thật.
- `Cors:AllowedOrigins`: thêm domain frontend production nếu khác localhost.

Upload logo chỉ nhận `png`, `jpg`, `jpeg`, `webp` và giới hạn 2MB.

## Build Production

Backend:

```powershell
dotnet publish src/STI.PlantPortal.Api/STI.PlantPortal.Api.csproj -c Release -o publish/api
```

Frontend:

```powershell
cd src/STI.PlantPortal.Web
$env:VITE_API_BASE_URL="https://your-api-host"
npm run build
```

Deploy thư mục `dist` của frontend bằng web server nội bộ, hoặc cấu hình reverse proxy để frontend gọi backend API. Với production, nên chạy backend sau HTTPS reverse proxy và thay `Jwt:Key`.

## Kiểm Tra

```powershell
dotnet build STI.PlantPortal.sln
cd src/STI.PlantPortal.Web
npm run build
```
