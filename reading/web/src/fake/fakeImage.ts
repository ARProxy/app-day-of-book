// 가짜 데이터로 돌 때(브라우저 시연·테스트) 쓰는 카메라·앨범 대역. 토스 앱 밖에서는 SDK 가 없어 사진을 받을 수 없으므로
// B1 의 "사진으로 찍기"·"앨범에서 고르기"가 막다른 곳이 되지 않게 작은 가짜 이미지를 바로 돌려준다.
// 실제 서버 모드에서는 쓰지 않는다 (src/sdk/camera.ts·album.ts 가 SDK 를 부른다).
import type { AlbumDeps } from '../sdk/album';
import type { CameraDeps } from '../sdk/camera';

/** 1x1 JPEG 의 앞부분. 내용은 중요하지 않고 가짜 서버가 크기 0 이 아닌 Blob 을 받으면 된다 */
export const FAKE_IMAGE_DATA_URI = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAA==';

export type FakePickOutcome = 'ok' | 'cancelled' | 'denied' | 'unavailable' | 'failed';

/** 테스트에서 취소·거부·오류를 흉내 낼 때 바꾼다 */
export const fakeImagePick: { outcome: FakePickOutcome } = { outcome: 'ok' };

class FakePermissionError extends Error {
  constructor() {
    super('permission denied (fake)');
    this.name = 'FakePermissionError';
  }
}

function fail(): never {
  if (fakeImagePick.outcome === 'denied') throw new FakePermissionError();
  throw new Error('카메라를 열지 못했어요.');
}

export const fakeCameraDeps: CameraDeps = {
  isSupported: () => fakeImagePick.outcome !== 'unavailable',
  isPermissionError: (error) => error instanceof FakePermissionError,
  openCamera: async () => {
    // 카메라에는 "취소" 응답 모양이 따로 없다(SDK 가 예외를 던진다, 추정) → 취소도 실패로 흉내 낸다
    if (fakeImagePick.outcome !== 'ok') fail();
    return { id: 'fake-camera-1', dataUri: FAKE_IMAGE_DATA_URI };
  },
};

export const fakeAlbumDeps: AlbumDeps = {
  isSupported: () => fakeImagePick.outcome !== 'unavailable',
  isPermissionError: (error) => error instanceof FakePermissionError,
  getAlbumItems: async () => {
    if (fakeImagePick.outcome === 'cancelled') return [];
    if (fakeImagePick.outcome !== 'ok') fail();
    return [{ id: 'fake-album-1', dataUri: FAKE_IMAGE_DATA_URI, type: 'PHOTO' }];
  },
};
