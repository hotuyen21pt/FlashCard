# Flashcard

Web app học bằng thẻ: React + TypeScript (Vite, Tailwind), FastAPI, Supabase Postgres, deploy trên Vercel.

## Chạy trên máy

Cần Docker và Node 22.22 trở lên.

```sh
docker compose up -d --build   # Postgres và API (8010)
cd frontend
npm install
npm run dev                    # http://localhost:5173
```

Ứng dụng không yêu cầu đăng nhập. Tất cả người truy cập cùng xem và sửa chung dữ liệu thẻ. Trên máy local mới, migration sẽ chạy khi Postgres được tạo lần đầu. Nếu đang dùng volume Docker cũ, áp dụng `supabase/migrations/0002_remove_auth.sql` một lần:

```sh
docker compose exec -T db psql -U postgres -d postgres < supabase/migrations/0002_remove_auth.sql
```

Mạng có kiểm tra TLS (ví dụ Cloudflare WARP) có thể báo lỗi chứng chỉ:

- Docker: chép chứng chỉ gốc vào `dev/certs/`, đuôi `.crt`, rồi build lại.
- npm: đặt biến môi trường `NODE_USE_SYSTEM_CA=1`.

Chạy test backend:

```sh
docker compose exec api pytest
```

## Đưa lên mạng

1. Tạo project trên Supabase. Mở **SQL Editor** và chạy lần lượt các file trong `supabase/migrations`. Với project đã có từ trước, chỉ chạy những file chưa chạy, và chạy **trước** khi deploy bản mới.
2. Đưa mã nguồn lên GitHub rồi import vào Vercel, giữ thư mục gốc của repo làm Root Directory.
3. Khai báo `DATABASE_URL` trong `.env.example` trên Vercel, dùng connection string Supabase **Transaction pooler** (port `6543`). Biến này là bí mật.
4. Sau khi deploy, mở `/api/health`. Kết quả đúng là `{"status":"ok"}`.

Không có đăng nhập hoặc phân quyền: bất kỳ ai truy cập website đều có thể xem, thêm, sửa và xóa toàn bộ dữ liệu chung. Không dùng cho dữ liệu riêng tư.

## Cấu trúc

- `frontend/src/pages`: đăng nhập, danh sách bộ thẻ, một bộ thẻ, màn hình học
- `frontend/src/lib/speech.ts`: Web Speech API (đọc to và nhập bằng giọng nói)
- `backend/app/main.py`: các API; `scheduler.py`: lịch ôn
- `api/index.py`: điểm vào của API trên Vercel

## Các cách học

- **Lật thẻ**: chạm để lật, lướt để qua thẻ, rồi tự chấm mức nhớ.
- **Trắc nghiệm**: chọn 1 trong 4 đáp án, đáp án sai lấy từ các thẻ khác trong bộ.
- **Nghe và gõ**: app đọc từ, bạn gõ lại, chỗ sai được tô màu.
- **Luyện nói**: app đọc mẫu, bạn nói lại, trình duyệt nhận giọng nói rồi so với thẻ. Cần mạng và trình duyệt có hỗ trợ (tốt nhất là Chrome, Edge).

Trong Trắc nghiệm, Nghe và gõ, Luyện nói, trả lời sai thì thẻ được hỏi lại ở cuối lượt. Trả lời đúng một thẻ chưa đến hạn không làm thay đổi lịch ôn.

Các tùy chọn (đảo chiều, trộn thẻ, âm thanh và rung, giao diện, hoa lá rơi, mèo) được lưu trong trình duyệt của từng thiết bị, không lưu vào database. iPhone không hỗ trợ rung trên web.

Chấm nhầm thì bấm **Hoàn tác** (phím Z). Lần chấm gần nhất được giữ trên máy, chỉ gửi đi khi chấm thẻ sau, rời màn hình học hoặc ẩn trang (`lib/store.ts`). Cuối buổi có tóm tắt và danh sách từ nên xem lại.

**Nhập nhiều thẻ**: dán danh sách từ Excel hoặc ghi chú, mỗi dòng một thẻ, tối đa 200 thẻ mỗi lần (`lib/importCards.ts`).

## Hành trình

Trang `/journey` có khu vườn (học xong một bộ thẻ thì có một cây hoa), lịch học tô màu và huy hiệu. Mỗi thiết bị giữ tiến độ của mình và gửi lên bảng `progress` trong Supabase; app cộng tất cả thiết bị lại, nên điện thoại và máy tính thấy cùng một khu vườn. Vì không có đăng nhập, tiến độ cũng là của chung như thẻ. Nếu chưa chạy `0004_progress.sql`, app vẫn học bình thường và chỉ giữ tiến độ trên thiết bị. Mã nằm trong `frontend/src/lib/progress.ts`.

Nền trang đổi theo giờ (bình minh, ngày, hoàng hôn, đêm) và mùa. Các bộ giao diện nằm trong `frontend/src/lib/look.ts` và phần `data-skin` của `frontend/src/index.css`.

## Bố cục

- Trang chủ là một tủ sách nhiều tầng (`components/Shelf.tsx`): mỗi bộ thẻ là một cuốn sách, gáy dày theo số thẻ, thẻ cần ôn nhô ra ở đầu sách. Bìa vải màu dịu lấy từ màu của bộ thẻ, có ba kiểu hoa văn. Ô tìm kiếm lọc sách theo tên, gõ không dấu cũng được, Enter mở cuốn đầu tiên. Có ít nhất hai tầng sách (trên điện thoại chiều cao tầng theo màn hình để thấy trọn cả tủ), thêm bộ thẻ thì thêm tầng. Sách được chia đều cho các tầng, tầng cuối là chép chính tả và hành trình.
- Bộ thẻ, chép chính tả và hành trình là một cuốn sổ mở (`components/Notebook.tsx`).
- Chọn một cuốn sách thì nó bay khỏi kệ, xoay bìa ra rồi mở trang (`components/OpeningBook.tsx`). Chạm hoặc bấm phím để bỏ qua. Máy bật chế độ giảm chuyển động thì trang đổi ngay.
- Con vật đồng hành (`components/PetCat.tsx`) có trên mọi trang; chọn con khác ở nút bảng màu, danh sách trong `lib/pets.ts`. Kéo để bế, thả ra thì nó rơi xuống phần tử có `data-perch` ngay bên dưới, như ván của từng tầng tủ; không có gì bên dưới thì nó đứng trên một kệ gỗ nhỏ của nó. Vào màn hình học thì nó giữ nguyên chỗ trên màn hình. Chỗ ngồi được nhớ trên thiết bị. Dùng bàn phím: phím mũi tên.

- Kéo sách để sắp xếp (điện thoại: giữ một lúc rồi kéo; bàn phím: Shift + mũi tên), ghim để sách đứng đầu. Ruy băng cho biết bộ thẻ đã thuộc nhiều, sách lâu không ôn thì bám bụi (`lib/books.ts`).
- Vòng tròn ở đầu trang chủ là mục tiêu thẻ mỗi ngày. Mục tiêu, thứ tự sách và sách đã ghim nằm trong cùng dữ liệu JSON với tiến độ ở bảng `progress`, nên không cần chạy thêm SQL; thay đổi mới nhất của các thiết bị được dùng.
- Học đều thì con vật có phụ kiện (3, 7, 14, 30 ngày liền). Dịp Giáng sinh và Tết tủ sách được trang trí (`lib/look.ts`, ngày Tết ghi sẵn trong mảng `TET`).
- Nhạc lo-fi, mưa, quán cà phê, lửa trại đều do trình duyệt tự tạo (`lib/lofi.ts`, `lib/ambience.ts`), không dùng file nhạc.
- Cuốn "Hướng dẫn" ở tầng cuối liệt kê các tiện ích (`components/Guide.tsx`). Thêm tính năng thì sửa ở đây.
- Chữ tiêu đề là Lora, giấy phép OFL, đóng gói cùng app.

## Từ điển

Nút Tra từ khi tạo hoặc sửa thẻ lấy phiên âm, nghĩa, ví dụ và từ đồng nghĩa từ [Free Dictionary API](https://freedictionaryapi.com), miễn phí và không cần key. Dữ liệu là của Wiktionary (CC BY-SA), nên app ghi nguồn ở nơi hiện nghĩa. Có tiếng Anh, Nhật, Hàn, Pháp, Đức, Việt; không có tiếng Trung. Trình duyệt gửi thẳng từ cần tra tới dịch vụ. Kết quả được lưu trong cột `cards.entry` (`supabase/migrations/0005_dictionary.sql`), nên học lúc mất mạng vẫn xem được. Mã nằm trong `frontend/src/lib/dictionary.ts` và `components/WordDetails.tsx`.

## Chép chính tả

Trang `/dictation`: dán một đoạn văn, app đọc từng câu bằng giọng đọc của thiết bị, bạn chép lại và app chấm. Dấu câu và chữ hoa không tính lỗi. Đoạn văn lưu trong trình duyệt, không gửi lên máy chủ của app. Một số giọng đọc trực tuyến của trình duyệt có thể gửi chữ cần đọc tới hãng làm trình duyệt.

## Nút Dịch

Nút Dịch khi tạo thẻ dùng [MyMemory](https://mymemory.translated.net), miễn phí và không cần key, giới hạn khoảng 5.000 ký tự mỗi ngày cho mỗi địa chỉ mạng. Chữ cần dịch được trình duyệt gửi thẳng tới MyMemory. Mã nằm trong `frontend/src/lib/translate.ts`; địa chỉ dịch vụ phải có trong `connect-src` của `vercel.json`.

## Cài lên điện thoại (PWA)

- Android (Chrome): mở menu ⋮, chọn "Cài đặt ứng dụng" hoặc "Thêm vào màn hình chính".
- iPhone (Safari): bấm nút Chia sẻ, chọn "Thêm vào MH chính".

Khi mất mạng, bạn vẫn học được các bộ thẻ đã tải về thiết bị (trang chủ tự tải tất cả). Kết quả học và thẻ mới được giữ lại, rồi tự gửi khi có mạng. Tạo, sửa, xóa bộ thẻ và sửa, xóa thẻ thì cần mạng. Cấu hình nằm trong `frontend/vite.config.ts`. Service worker chỉ có trong bản build, không có khi chạy `npm run dev`.
