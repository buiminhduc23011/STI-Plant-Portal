# Hướng dẫn Build & Cài đặt STI Plant Portal

Thư mục `deploy/` chứa các script để **đóng gói** và **triển khai** hệ thống quản lý ứng dụng và Cổng thông tin nhà máy (STI Plant Portal) lên máy chủ sản xuất.

```
deploy/
├── build.ps1       # Build React (Web) + Publish .NET (Api) → dist-sti-plant-portal/
├── setup.ps1       # Wizard cài đặt & cấu hình (Windows Service)
├── deploy.ps1      # Wrapper tổng hợp (gọi setup.ps1)
└── GUIDE.md        # File hướng dẫn này
```

---

## Yêu cầu môi trường build

| Công cụ | Yêu cầu | Môi trường kiểm thử |
|---------|---------|---------------------|
| .NET SDK | 8.0 / 9.0 / 10.0 trở lên | .NET SDK 8.0+ |
| Node.js | 18 trở lên (có `npm` hoặc `pnpm`) | Node.js v18+ |
| PowerShell | 5.1 trở lên | Windows PowerShell / PWSH |

## Yêu cầu máy đích (Production)

| Thành phần | Ghi chú |
|-----------|---------|
| **Cơ sở dữ liệu** | SQLite (`plantportal.db`) hoặc SQL Server |
| **.NET Runtime** | ASP.NET Core Runtime 8.0/9.0+ tương ứng (nếu dùng framework-dependent build) |

---

## Bước 1 – Build & Đóng gói

Chạy từ **thư mục gốc** của repository:

```powershell
# Build mặc định (Tự động tạo thư mục STI-Plant-Portal-v1.0.2/ và file zip tương ứng)
.\deploy\build.ps1

# Build tự vận hành (Self-contained, đã tích hợp sẵn runtime, không cần cài .NET trên máy đích)
.\deploy\build.ps1 -SelfContained -Runtime win-x64

# Chỉ định thư mục output tùy chọn hoặc không nén zip
.\deploy\build.ps1 -OutputDir "C:\Release\STI-Plant-Portal-v1.0.2" -NoZip
```

Sau khi build hoàn tất, thư mục `STI-Plant-Portal-v1.0.2/` (và file `STI-Plant-Portal-v1.0.2.zip`) sẽ được tạo ra với cấu trúc:

```
STI-Plant-Portal-v1.0.2/
├── server/                     # Backend đã được publish
│   ├── STI.PlantPortal.Api.exe
│   ├── appsettings.json
│   └── wwwroot/                # Frontend SPA tích hợp (phục vụ trực tiếp bởi Web Server)
│       ├── index.html
│       └── ...
├── deploy.ps1
├── setup.ps1
└── GUIDE.md
```

> **Lưu ý**: Giao diện web được phục vụ trực tiếp bởi Web Server tích hợp của .NET API trên cùng một cổng (port). Bạn không cần cài đặt Node.js hay Nginx/IIS phụ trợ trên máy chủ sản xuất.

---

## Bước 2 – Triển khai trên máy đích

Giải nén file zip hoặc sao chép thư mục `STI-Plant-Portal-v1.0.2/` lên máy chủ đích. Mở **PowerShell với quyền Administrator**:

```powershell
cd C:\path\to\STI-Plant-Portal-v1.0.2

# Chạy trình hướng dẫn cài đặt và thiết lập Windows Service
powershell -ExecutionPolicy Bypass -File deploy.ps1

# Hoặc cài đặt vào thư mục tùy chọn (mặc định là C:\StiPlantPortal)
powershell -ExecutionPolicy Bypass -File deploy.ps1 -InstallDir D:\STI-PlantPortal
```

Trình hướng dẫn (Wizard) sẽ hiển thị và yêu cầu bạn nhập các thông số:

```
── Server Settings ─────────────────────────────────────
  (Press Enter to keep current/default value)

  API Server Port [2016] :
  Database Connection String [Data Source=plantportal.db] :
  Change JWT signing key (recommended for production)? [y/N] :

── Windows Service ───────────────────────────────────────
  Install 'STI.PlantPortal.Server' as a Windows Service? [Y/n] :
  Start 'STI.PlantPortal.Server' service now? [Y/n] :
```

Sau khi hoàn tất cài đặt:
- Cấu hình sẽ được lưu vào file `server/appsettings.Production.json`.
- Hệ thống sẽ tự động khởi tạo/cập nhật dịch vụ Windows Service mang tên `STI.PlantPortal.Server` với chế độ tự động chạy (`Automatic`).
- Truy cập Cổng thông tin tại địa chỉ: `http://<server-ip>:2016` (hoặc cổng cấu hình).

---

## Quản lý dịch vụ Windows Service

Sử dụng PowerShell (Admin) để quản lý trạng thái dịch vụ:

```powershell
# Xem trạng thái dịch vụ
Get-Service STI.PlantPortal.Server

# Khởi động / Dừng / Khởi động lại dịch vụ
Start-Service   STI.PlantPortal.Server
Stop-Service    STI.PlantPortal.Server
Restart-Service STI.PlantPortal.Server

# Xem log lỗi/thông tin hệ thống thông qua Event Viewer
Get-EventLog -LogName Application -Source STI.PlantPortal.Server -Newest 30

# Xóa bỏ Windows Service khi gỡ cài đặt
sc.exe delete STI.PlantPortal.Server
```

---

## Chạy ứng dụng thủ công (Không thông qua Service)

Nếu bạn không muốn chạy dưới dạng Windows Service (ví dụ để debug trực tiếp cấu hình production):

```powershell
cd C:\StiPlantPortal\server
$env:ASPNETCORE_ENVIRONMENT = "Production"
.\STI.PlantPortal.Api.exe
```

---

## Cập nhật phiên bản mới

Để cập nhật phiên bản mới mà giữ nguyên cơ sở dữ liệu và cấu hình cũ:

1. Đóng gói mã nguồn mới bằng `build.ps1`.
2. Mở PowerShell với quyền Administrator trên máy chủ sản xuất và chạy:

```powershell
# Dừng dịch vụ
Stop-Service STI.PlantPortal.Server

# Copy đè file mới (ngoại trừ file cấu hình và file database)
Copy-Item .\dist-sti-plant-portal\server\* -Destination "C:\StiPlantPortal\server\" -Recurse -Force -Exclude appsettings.Production.json, plantportal.db*

# Khởi động lại dịch vụ
Start-Service STI.PlantPortal.Server
```
