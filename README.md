# KrochetLab

Ứng dụng vẽ và quản lý chart móc len.

- `apps/web`: giao diện (React, Vite)
- `apps/api`: máy chủ (NestJS, Better Auth, Prisma)
- `packages/pattern`: định dạng chart, bộ đọc ký hiệu và đếm mũi, dùng chung cho web và API

## Chạy trên Windows

Cần Node 22.19 trở lên (nên dùng Node 26 LTS). Không cần cài pnpm, Docker hay Postgres: Corepack có sẵn trong Node 22 sẽ tải pnpm, còn Postgres dùng khi phát triển nằm trong `node_modules`.

Node 26 không kèm Corepack. Khi nâng lên Node 26, chạy `npm install -g corepack` một lần.

Lần đầu, mở PowerShell trong thư mục này:

```powershell
corepack pnpm install
corepack pnpm init-env
```

Mỗi lần làm việc, mở hai cửa sổ.

Cửa sổ 1, cơ sở dữ liệu:

```powershell
corepack pnpm db
```

Cửa sổ 2, ứng dụng (`db:migrate` chỉ cần chạy lần đầu và khi có migration mới):

```powershell
corepack pnpm db:migrate
corepack pnpm dev
```

Mở http://localhost:5173. Email xác nhận và email đặt lại mật khẩu không gửi đi thật: link hiện trong cửa sổ 2.

## Kiểm tra

```powershell
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
```

`test` tự tạo một Postgres tạm, không đụng tới dữ liệu đang dùng.

## Thay đổi bảng

Sửa `apps/api/prisma/schema.prisma`, rồi:

```powershell
corepack pnpm --filter @krochet/api exec prisma migrate dev --name ten-thay-doi
```

Bảng mới cần thêm dòng `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` vào file migration, để Data API của Supabase không đọc được bảng.

## Trước khi lên production

- Gắn dịch vụ gửi email vào `apps/api/src/email.ts`. Chưa có thì API cố ý không khởi động.
- Đặt `NODE_ENV=production`, `APP_URL` (địa chỉ web), `DATABASE_URL` (Supabase) và `BETTER_AUTH_SECRET` mới trên Render.
- Cho Vercel chuyển tiếp `/api/*` sang Render, để cookie đăng nhập dùng chung một địa chỉ.
- Cấu hình `advanced.ipAddress` trong `apps/api/src/auth.ts` theo proxy thật. Chưa có thì mọi người dùng chung một giới hạn số lần thử.
