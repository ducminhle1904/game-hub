"""Trang mẫu: đề xuất cho một game TƯỞNG TƯỢNG, mọi con số đều bịa. Mỗi khối hay dùng có mặt một lần.

Chạy: python3 .claude/skills/visual-brief/examples/mau.py /tmp/mau.html
Chép phần cần dùng sang script của mình rồi thay nội dung.
"""
import os
import sys

sys.dont_write_bytecode = True  # không để lại __pycache__ trong repo
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scripts'))
from scene import MOODS, Scene, blob, person, poly  # noqa: E402
from visual_kit import *  # noqa: E402,F403


def forest(v, z=-5):
    for i, x in enumerate((-15, -11, -7, -3, 1, 5, 9, 13)):
        v.tree(x, z - i % 2 * .6, 6, 2.1, i * 7)


def hero():
    """Màn hình chơi: cảnh ở dưới, khung giao diện ở trên."""
    v = Scene(960, 460, 28, 'dusk', oy=240)
    forest(v)
    v.ring(4.5, 1.5, 2.6)
    v.put('knight', -4, 1.2, 1.15)
    v.put('healer', -7, 3, 1.1)
    for x, z in ((4, 1), (5.6, 2), (4.6, 2.6)):
        v.put('skeleton', x, z, 1.1, flip=True)
    v.put('boar', 10, 3, 1.1, flip=True)
    hud = plate(14, 14, 190, 48) + text(30, 44, 'Đêm 2', 18) + label(480, 36, 'Nhử lợn rừng lao qua bầy xương', 17, w=330)
    return v.svg('Phác thảo màn hình: nhử lợn rừng lao vào bầy xương', hud + arrow(v.at(8.6, 2.8, .8), v.at(6.8, 2.2, .8), 10, 4), vignette=True)


def rule(step):
    v = Scene(440, 300, 24, 'dusk')
    forest(v, -4.6)
    v.put('knight', -4.5, 1.5, 1.15)
    if step == 1:
        v.put('boar', 5.5, 1, 1.15, flip=True)
    if step == 2:
        v.lane(-3.4, 1.4, -3, 9, 2)
        v.put('boar', 5.5, 1, 1.15, flip=True)
    if step == 3:
        v.put('boar', -1.6, 1.3, 1.15, flip=True)
    for x, z in ((.6, .6), (2, 1.8)):
        v.put('skeleton', x, z, 1, flip=True, cls='flat' if step == 3 else '')
    over = {1: '', 2: label(300, 270, 'báo 0,9 giây', 16), 3: label(300, 60, 'RẦM!', 26)}[step]
    return v.svg(('Đứng cho lợn thấy', 'Vệt báo hiện ra', 'Lợn húc văng bầy xương')[step - 1], over)


def plan():
    """Một phòng nhìn thẳng từ trên, 1 m = 20 điểm."""
    ground, spots, *_ = MOODS['dusk']
    o = f'<rect width="640" height="440" fill="{spots[1]}"/><rect x="50" y="40" width="540" height="340" rx="40" fill="{ground}"/>'
    for i in range(64):
        x, y = (i % 20 * 34, (8, 418)[i // 20]) if i < 40 else ((18, 622)[i % 2], (i - 40) * 18)
        o += blob(x, y, 24, 24, i, 'dusk', i % 2 == 0)
    o += poly([(150, 190), (470, 150), (474, 190), (154, 230)], 'url(#warn)', 'stroke="#ffe9d6" stroke-width="2"')
    for x, y in ((280, 190), (330, 176), (380, 180)):
        o += f'<circle cx="{x}" cy="{y}" r="11" fill="#f1ede2" stroke="{INK}" stroke-width="2.5"/>'
    o += f'<circle cx="130" cy="214" r="12" fill="#5aa7f5" stroke="#fff" stroke-width="2.5"/><ellipse cx="500" cy="166" rx="24" ry="14" fill="#6d5346" stroke="{INK}" stroke-width="2.5"/>'
    return svg(640, 440, o + callout(130, 180, 1) + callout(330, 142, 2) + callout(500, 130, 3) + label(320, 406, '27 m', 16), 'Phòng đánh nhìn từ trên')


def menu():
    b = ui_text(16, 32, 'Chọn đêm', 18, 800)
    for i, (name, note) in enumerate((('Đêm 1', 'Bìa rừng'), ('Đêm 2', 'Bầy lợn'), ('Đêm 3', 'Chưa mở'))):
        b += ui_box(12, 50 + i * 76, 196, 66, UI['soft'] if i == 2 else '#fff') + ui_image(20, 58 + i * 76, 50, 50) + ui_text(82, 80 + i * 76, name, 14, 700) + ui_text(82, 99 + i * 76, note, 12)
    return ui_screen(220, 350, b + ui_button(12, 298, 196, 'Vào chơi', h=40), 'Wireframe màn chọn đêm trên điện thoại', 'phone')


p = Page('Đêm Săn: thêm bầy lợn rừng', 'Mình đề nghị <b>làm một đêm để chơi thử</b>, vui rồi mới làm tiếp.')
p.header(hero(), 'Phác thảo. Game và mọi con số trong trang mẫu này là bịa.',
         [('1 luật mới', 'nhử lợn húc quái'), ('18 đến 60 quái', '1 đến 4 người'), ('khoảng 4 phút', 'bot chơi'), ('3 đến 4 PR', 'ước lượng')])
p.section('luat', 'Luật mới', strip([(rule(1), 'Đứng cho lợn thấy.'), (rule(2), 'Vệt báo hiện ra, né sang bên.'), (rule(3), 'Lợn húc văng bầy xương.')]), kind='ve')
p.section('phong', 'Một phòng nhìn từ trên', split(fig(plan()), numbered([('Người nhử', 'Đứng thẳng hàng với bầy quái'), ('Bầy xương', 'Nằm giữa đường lợn chạy'), ('Lợn rừng', 'Báo trước 0,9 giây')])), kind='ve')
p.section('menu', 'Chỗ vào chơi', split(fig(hbars((('Thẻ to như bây giờ', 9, False), ('Thẻ gọn', 5, True)), ' giây', title='Thời gian tìm nút'), 'Thẻ gọn thì vào trận nhanh hơn.', 'Mất bao lâu để bấm vào chơi'), fig(menu())), kind='ve')

four = ('1 người', '2 người', '3 người', '4 người')
p.section('kho', 'Khó cỡ nào', kind='do', body=grid(2,
    fig(legend(('hl', 'Có nhử'), ('mu', 'Không nhử'), ('zone', 'Mục tiêu 10 đến 30%')) + columns(four, (('Không nhử', (3, 4, 4, 5), False), ('Có nhử', (14, 18, 22, 21), True)), '%', 40, (10, 30), 'Phần quái chết vì lợn húc'), title='Quái chết vì lợn húc'),
    fig(legend(('soft', 'Mục tiêu'), ('solid', 'Đo được')) + bands(four, ((70, 80), (85, 95), (85, 95), (88, 97)), (('Đo được', (74, 90, 97, 99)),), 40, 100, title='Tỉ lệ bot thắng', band_name='Mục tiêu'), 'Nhóm 3 và 4 người đang hơi dễ.', 'Tỉ lệ bot thắng')))
p.section('nhip', 'Nhịp một đêm', fig(journey((('Bìa rừng', 1, False), ('Trận 1', 3, False), ('Nghỉ', 0, False), ('Trận 2', 4, False), ('Đầu đàn', 5, True), ('Bình minh', 1, False)),
          title='Độ căng trong một đêm', groups=(('Nửa đầu', 0, 2), ('Nửa sau', 3, 5))), cls='wide'), kind='ve')
p.section('may', 'Máy chạy nổi không', meters(meter('Lệnh vẽ', 88, 160, '88 / 160'), meter('Tam giác', 240, 350, '240 / 350 nghìn'), meter('Tải lần đầu', 3.4, 3.5, '3,4 / 3,5 MB', True)), kind='do')
p.section('cong', 'Tốn bao nhiêu công', fig(ranges((('Một đêm', 900, 1400, True), ('Đủ ba đêm', 2400, 3600, False), ('Đêm 1 đã làm, để so', 1100, 1100, False)), 4000, 'Số dòng code'), 'Tính bằng số dòng code.', cls='wide'), kind='uoc')
p.section('buoc', 'Làm theo thứ tự nào', split(fig(gauge(((0, 10, 'bỏ', False), (10, 30, 'đạt', True), (30, 60, 'chỉ chờ lợn húc', False)), 'Ngưỡng đạt của bản thử'), 'Bản thử đạt khi lợn hạ 10 đến 30% số quái.'),
          roadmap([('Khối xám', 'Một phòng, chưa có hình', 'bạn chơi thử'), ('Đêm 2 thật', 'Hình, tiếng, quái', ''), ('Mở cho mọi người', 'Ảnh bìa, huy hiệu', 'chơi cả đêm')])), kind='ve')
p.section('chon', 'Bạn chọn giúp mình', grid(2, choice('1. Làm tới đâu?', ('Một đêm, chơi thử đã', 'Đủ ba đêm'), 0, 'Hỏng thì chỉ mất một đêm.'), choice('2. Nhóm bạn hay chơi kiểu nào?', ('Chung một TV', 'Mỗi người một máy'))))
p.details('Điều nào chắc, điều nào chưa', grid(3, bullets('Đã đo', ['Quái chết vì lợn húc']), bullets('Mới suy ra', ['Số dòng code']), bullets('Chưa ai thử', ['Nhử lợn có vui không'])))
p.details('Bảng số liệu', table(('Quái chết vì lợn, %',) + four, (('Không nhử', 3, 4, 4, 5), ('Có nhử', 14, 18, 22, 21))))
p.save(sys.argv[1] if len(sys.argv) > 1 else 'mau.html')
