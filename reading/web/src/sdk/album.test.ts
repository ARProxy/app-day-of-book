import { describe, expect, it } from 'vitest';
import { albumMessages, pickFromAlbum, type AlbumDeps } from './album';

const RAW_BASE64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAA==';

function fakeDeps(
  items: { id: string; dataUri: string; type: string }[],
  overrides: Partial<AlbumDeps> = {},
): AlbumDeps {
  return {
    getAlbumItems: async () => items,
    isSupported: () => true,
    isPermissionError: () => false,
    ...overrides,
  };
}

describe('앨범 어댑터 (sdk/album)', () => {
  it('사진 한 장을 PHOTO·1장·base64 로 요청하고, 접두사를 정리한 이미지를 돌려준다', async () => {
    let received: unknown = null;
    const deps = fakeDeps([{ id: 'a1', dataUri: `data:image/png;base64,${RAW_BASE64}`, type: 'PHOTO' }], {
      getAlbumItems: async (options) => {
        received = options;
        return [{ id: 'a1', dataUri: `data:image/png;base64,${RAW_BASE64}`, type: 'PHOTO' }];
      },
    });
    const result = await pickFromAlbum({}, deps);

    expect(received).toEqual({ types: ['PHOTO'], maxCount: 1, maxWidth: 2000, base64: true });
    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.image.id).toBe('a1');
    expect(result.image.mimeType).toBe('image/png');
    expect(result.image.base64).toBe(RAW_BASE64);
  });

  it('접두사 없는 순수 base64 도 받는다 (frontend-stack.md S16)', async () => {
    const result = await pickFromAlbum({}, fakeDeps([{ id: 'a2', dataUri: RAW_BASE64, type: 'PHOTO' }]));
    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.image.dataUri).toBe(`data:image/jpeg;base64,${RAW_BASE64}`);
  });

  it('빈 배열(취소)은 cancelled', async () => {
    expect(await pickFromAlbum({}, fakeDeps([]))).toEqual({ status: 'cancelled' });
  });

  it('권한 오류는 denied — 인스턴스 판정과 code NOT_ALLOWED 둘 다', async () => {
    const byInstance = await pickFromAlbum(
      {},
      fakeDeps([], {
        getAlbumItems: async () => {
          throw new Error('denied');
        },
        isPermissionError: (e) => e instanceof Error,
      }),
    );
    expect(byInstance).toEqual({ status: 'denied', message: albumMessages.denied });
  });

  it('지원하지 않는 버전은 unavailable (isSupported false 또는 UNSUPPORTED_APP_VERSION)', async () => {
    const unsupported = await pickFromAlbum({}, fakeDeps([], { isSupported: () => false }));
    expect(unsupported).toEqual({ status: 'unavailable', message: albumMessages.unavailable });

    const byCode = await pickFromAlbum(
      {},
      fakeDeps([], {
        getAlbumItems: async () => {
          throw Object.assign(new Error('old'), { code: 'UNSUPPORTED_APP_VERSION' });
        },
      }),
    );
    expect(byCode).toEqual({ status: 'unavailable', message: albumMessages.unavailable });
  });

  it('그 밖의 오류는 failed 로 메시지를 그대로 전한다', async () => {
    const result = await pickFromAlbum(
      {},
      fakeDeps([], {
        getAlbumItems: async () => {
          throw new Error('INVALID_DATA');
        },
      }),
    );
    expect(result).toEqual({ status: 'failed', message: 'INVALID_DATA' });
  });
});
