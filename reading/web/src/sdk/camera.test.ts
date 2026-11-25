import { describe, expect, it } from 'vitest';
import { imageToBlob, normalizeImageData, takePhoto, type CameraDeps } from './camera';

// 1x1 JPEG 의 앞부분. 내용은 중요하지 않고 base64 형식만 맞으면 된다
const RAW_BASE64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAA==';

function fakeDeps(dataUri: string, overrides: Partial<CameraDeps> = {}): CameraDeps {
  return {
    openCamera: async () => ({ id: 'img-1', dataUri }),
    isSupported: () => true,
    isPermissionError: () => false,
    ...overrides,
  };
}

describe('카메라 base64 접두사 (frontend-stack.md S16)', () => {
  it('data: 접두사가 있으면 떼고 MIME 을 읽는다', async () => {
    const result = await takePhoto({}, fakeDeps(`data:image/png;base64,${RAW_BASE64}`));

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.image.id).toBe('img-1');
    expect(result.image.base64).toBe(RAW_BASE64);
    expect(result.image.mimeType).toBe('image/png');
    expect(result.image.dataUri).toBe(`data:image/png;base64,${RAW_BASE64}`);
  });

  it('접두사가 없는 순수 base64 도 그대로 받고 dataUri 를 만들어 준다', async () => {
    const result = await takePhoto({}, fakeDeps(RAW_BASE64));

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.image.base64).toBe(RAW_BASE64);
    expect(result.image.mimeType).toBe('image/jpeg');
    expect(result.image.dataUri).toBe(`data:image/jpeg;base64,${RAW_BASE64}`);
  });

  it('두 형태가 같은 Blob 을 만든다', () => {
    const withPrefix = imageToBlob(normalizeImageData(`data:image/jpeg;base64,${RAW_BASE64}`));
    const without = imageToBlob(normalizeImageData(RAW_BASE64));

    expect(withPrefix.size).toBeGreaterThan(0);
    expect(withPrefix.size).toBe(without.size);
    expect(withPrefix.type).toBe('image/jpeg');
  });
});

describe('takePhoto 실패 분기', () => {
  it('maxWidth 기본값은 2000 이고 base64: true 로 부른다', async () => {
    let received: { base64: boolean; maxWidth: number } | null = null;
    const deps = fakeDeps(RAW_BASE64, {
      openCamera: async (options) => {
        received = options;
        return { id: 'x', dataUri: RAW_BASE64 };
      },
    });
    await takePhoto({}, deps);
    expect(received).toEqual({ base64: true, maxWidth: 2000 });
  });

  it('권한 거부는 denied', async () => {
    const deps = fakeDeps(RAW_BASE64, {
      openCamera: async () => {
        throw new Error('permission');
      },
      isPermissionError: () => true,
    });
    expect((await takePhoto({}, deps)).status).toBe('denied');
  });

  it('지원하지 않는 버전은 unavailable', async () => {
    const deps = fakeDeps(RAW_BASE64, { isSupported: () => false });
    expect((await takePhoto({}, deps)).status).toBe('unavailable');
  });

  it('빈 결과는 failed', async () => {
    expect((await takePhoto({}, fakeDeps(''))).status).toBe('failed');
  });
});
