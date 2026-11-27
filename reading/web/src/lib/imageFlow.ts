// B1 → B2: 사진 한 장을 받는 공통 절차. 카메라·앨범 어댑터(src/sdk/)의 결과를 한 모양으로 합쳐 B2 가 분기한다.
// 가짜 데이터 모드(서버 없음)에서는 토스 앱 밖이라 SDK 를 쓸 수 없어 가짜 카메라·앨범(src/fake/fakeImage.ts)을 쓴다 (notificationFlow 와 같은 방식).
import { resolveApiMode } from '../api/config';
import { fakeAlbumDeps, fakeCameraDeps } from '../fake/fakeImage';
import { pickFromAlbum } from '../sdk/album';
import { takePhoto, type CapturedImage } from '../sdk/camera';

export type ImageSource = 'camera' | 'album';

export type PickImageOutcome =
  | { status: 'ok'; image: CapturedImage }
  /** 고르지 않고 닫음 → B1 */
  | { status: 'cancelled' }
  /** 권한 거부 · 토스 앱 밖 · 구버전 · 그 밖의 실패. `message` 를 그대로 보이고 대안(다시 시도 · 직접 쓰기)을 둔다 */
  | { status: 'denied' | 'unavailable' | 'failed'; message: string };

export async function pickImage(source: ImageSource): Promise<PickImageOutcome> {
  const fake = resolveApiMode() === 'fake';
  if (source === 'album') {
    return pickFromAlbum({}, fake ? fakeAlbumDeps : undefined);
  }
  return takePhoto({}, fake ? fakeCameraDeps : undefined);
}
