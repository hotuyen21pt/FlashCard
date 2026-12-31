import { accent } from '../lib/accent'
import { Dialog } from './Dialog'
import { Icon, type IconName } from './Icon'

const COLORS = ['#c8434d', '#2f66b0', '#2b7a58', '#6b4fb3', '#a86608', '#17758a']

const PARTS: { title: string; lines: [IconName, string, string][] }[] = [
  {
    title: 'Học',
    lines: [
      [
        'cards',
        'Thẻ 2 mặt',
        'Chạm để lật, lướt để qua thẻ, rồi chấm Quên, Khó, Nhớ hoặc Dễ. App tự hẹn ngày ôn lại.',
      ],
      ['undo', 'Hoàn tác', 'Chấm nhầm thì bấm Hoàn tác (phím Z) trước khi chấm thẻ sau.'],
      [
        'quiz',
        'Trắc nghiệm, nghe, luyện nói',
        'Mở một cuốn sách rồi chọn cách học trong danh sách.',
      ],
      [
        'headphones',
        'Chép chính tả',
        'Nghe từng câu và gõ lại. Biểu tượng tai nghe ở tầng dưới của tủ.',
      ],
      [
        'bell',
        'Nhắc ôn',
        'Báo ra điện thoại khi có thẻ sắp quên. Bật ở nút hình người trên trang chủ.',
      ],
      ['flag', 'Mục tiêu mỗi ngày', 'Vòng tròn ở đầu trang chủ. Bấm vào để đổi số thẻ.'],
    ],
  },
  {
    title: 'Thêm thẻ',
    lines: [
      ['book', 'Tra từ', 'Lấy phiên âm, nghĩa, ví dụ và từ đồng nghĩa từ từ điển.'],
      ['translate', 'Dịch', 'Viết một mặt, app dịch sang mặt còn lại.'],
      ['mic', 'Đọc để viết', 'Bấm micro và nói, chữ tự hiện ra.'],
      ['list', 'Nhập nhiều thẻ', 'Dán danh sách từ Excel hoặc ghi chú, mỗi dòng thành một thẻ.'],
    ],
  },
  {
    title: 'Tủ sách',
    lines: [
      [
        'swap',
        'Sắp xếp sách',
        'Kéo một cuốn tới chỗ khác, tầng nào cũng được. Trên điện thoại thì giữ một lúc rồi kéo. Nút Sắp xếp xếp lại theo ngày.',
      ],
      ['pin', 'Ghim', 'Mở sách rồi bấm ghim để cuốn đó luôn đứng đầu.'],
      [
        'star',
        'Ruy băng và bụi',
        'Ruy băng: đã thuộc nhiều, màu vàng là gần hết. Phủ bụi: lâu chưa ôn.',
      ],
      ['search', 'Tìm sách', 'Gõ tên sách, không cần dấu.'],
    ],
  },
  {
    title: 'Góc của bạn',
    lines: [
      ['flame', 'Hành trình', 'Khu vườn, lịch học và huy hiệu. Tờ lịch ở tầng dưới của tủ.'],
      [
        'gift',
        'Bạn đồng hành',
        'Kéo để bế, chạm để vuốt ve. Có sẵn nơ, vòng chuông và hoa cài; học đều thì có thêm khăn, mũ, kính, vương miện.',
      ],
      [
        'palette',
        'Giao diện',
        'Đổi phong cảnh, con vật và phụ kiện ở nút bảng màu. Nút mặt trăng đổi ngày và đêm; ban đêm có đèn bàn chiếu lên thẻ.',
      ],
      [
        'sound',
        'Nhạc và âm thanh nền',
        'Bật nhạc, bấm loa để thêm tiếng mưa, quán cà phê hoặc lửa trại.',
      ],
      ['person', 'Tài khoản', 'Thẻ và tiến độ là của riêng bạn, đăng nhập ở máy khác vẫn thấy.'],
      ['bolt', 'Học khi mất mạng', 'Thẻ có sẵn trên máy. Kết quả tự gửi đi khi có mạng lại.'],
    ],
  },
]

/** What the app can do, and where to find it. */
export function Guide({ onClose }: { onClose(): void }) {
  return (
    <Dialog title="App có gì?" icon="book" wide onClose={onClose}>
      {() => (
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {PARTS.map(({ title, lines }, part) => (
            <section key={title}>
              <h3 className="font-display text-lg font-bold">{title}</h3>
              <ul className="mt-2 grid gap-3">
                {lines.map(([icon, name, how], i) => (
                  <li key={name} className="flex gap-3">
                    <span
                      style={accent(COLORS[(part + i) % COLORS.length])}
                      className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft"
                    >
                      <Icon name={icon} />
                    </span>
                    <p className="text-sm">
                      <strong className="block text-base leading-tight">{name}</strong>
                      {how}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Dialog>
  )
}
