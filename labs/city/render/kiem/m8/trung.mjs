// Lõi: bao nhiêu người ngoài trời đứng trùng khít một chỗ, theo từng nơi (đọc thẳng thế giới của lõi)
const S = '/private/tmp/city/render/wt/games/city/sim/'; import { readdirSync } from 'node:fs'; console.log(readdirSync(`${S}core`).join(' '), '|', readdirSync(`${S}`).join(' '));
