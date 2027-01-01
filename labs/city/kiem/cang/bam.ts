import { digest, run } from '../../sim/giao-cang/core/sim.ts';
import { town } from '../../sim/giao-cang/check/setup.ts';
import { DAY } from '../../sim/giao-cang/core/types.ts';
const w = town(1, 1000, 'modern', 30); run(w, 24 * DAY); console.log(digest(w));
