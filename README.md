# Flashcard

Web app học bằng thẻ: React + TypeScript (Vite, Tailwind), FastAPI, Supabase (Postgres và đăng nhập), deploy trên Vercel.

## Chạy trên máy

Cần Docker và Node 22.22 trở lên.

```sh
docker compose up -d --build   # Postgres, API (8010), đăng nhập giả lập (8011)
cd frontend
npm install
npm run dev                    # http://localhost:5173
```

Bản chạy trên máy không cần tài khoản Supabase: đăng nhập bằng email bất kỳ và mật khẩu từ 8 ký tự. Dịch vụ giả lập này nằm trong `dev/` và không được deploy.

Mạng có kiểm tra TLS (ví dụ Cloudflare WARP) có thể báo lỗi chứng chỉ:

- Docker: chép chứng chỉ gốc vào `dev/certs/`, đuôi `.crt`, rồi build lại.
- npm: đặt biến môi trường `NODE_USE_SYSTEM_CA=1`.

Chạy test backend:

```sh
docker compose exec api pytest
```

## Đưa lên mạng

1. Tạo project trên Supabase. Mở **SQL Editor**, chạy nội dung `supabase/migrations/0001_init.sql`.
2. Trong phần JWT signing keys, kiểm tra project đang dùng khóa ES256 hoặc RS256. API từ chối khóa cũ HS256.
3. Trong phần Auth, đặt mật khẩu tối thiểu 8 ký tự và chọn cách xác nhận email. Dịch vụ email mặc định của Supabase chỉ gửi cho thành viên của tổ chức, tối đa 2 email mỗi giờ. Muốn người khác đăng ký được thì cài SMTP riêng, hoặc tắt "Confirm email".
4. Đưa mã nguồn lên GitHub rồi import vào Vercel, giữ thư mục gốc của repo làm Root Directory.
5. Khai báo các biến trong `.env.example` trên Vercel. `DATABASE_URL` là bí mật, không đặt tên bắt đầu bằng `VITE_`.
6. Sau khi deploy, mở `/api/health`. Kết quả đúng là `{"status":"ok"}`.

## Cấu trúc

- `frontend/src/pages`: đăng nhập, danh sách bộ thẻ, một bộ thẻ, màn hình học
- `frontend/src/lib/speech.ts`: Web Speech API (đọc to và nhập bằng giọng nói)
- `backend/app/main.py`: các API; `scheduler.py`: lịch ôn
- `api/index.py`: điểm vào của API trên Vercel
