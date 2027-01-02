// Hai quái của Đèo Rước Dâu, đồ trong pass.glb đeo lên thân xương: Kẻ Cướp Dâu (nón, cuộn dây, móc), Kẻ Lăn Đá (áo rơm, gùi đá, đòn bẩy).
import { gear, wear, type Bone } from './foes-fair.ts';

export const passGear = gear('pass');
export const dressSnatcher = (bone: Bone): void => wear(bone, [['chest', 'snatcher_coil'], ['head', 'snatcher_veil'], ['handslot.r', 'snatcher_hook']]);
export const dressRoller = (bone: Bone): void => wear(bone, [['chest', 'roller_basket'], ['handslot.r', 'roller_lever']]);
