import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from '../api/errors';
import { fakeApi, fakeLatencyMs, fakeState } from './fakeApi';

/** 크기가 0 이 아닌 아무 이미지. 내용은 가짜 서버가 보지 않는다 */
const anyImage = new Blob(['jpeg'], { type: 'image/jpeg' });

async function captureError(): Promise<ApiError> {
  try {
    await fakeApi.createCapture(anyImage);
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('createCapture 가 실패해야 한다');
}

describe('가짜 글자 추출 오류 (서버 POST /api/captures 와 같은 코드·상한)', () => {
  beforeEach(() => {
    fakeLatencyMs.value = 0;
  });

  it('IMAGE_TOO_LARGE 는 413 이고 안내 문구의 상한이 서버 설정(10MB, 2,500만 픽셀)과 같다', async () => {
    fakeState.reset({ capture: 'IMAGE_TOO_LARGE' });
    const error = await captureError();
    expect(error.status).toBe(413);
    expect(error.code).toBe('IMAGE_TOO_LARGE');
    expect(error.message).toContain('10MB');
    expect(error.message).toContain('2,500만 픽셀');
    // D-I30 전의 옛 상한이 다시 들어오면 잡는다
    expect(error.message).not.toContain('5천만');
  });

  it('CAPTURE_LIMIT_EXCEEDED 는 429 이고 하루 50장을 안내한다', async () => {
    fakeState.reset({ capture: 'CAPTURE_LIMIT_EXCEEDED' });
    const error = await captureError();
    expect(error.status).toBe(429);
    expect(error.message).toContain('50장');
  });

  it('빈 파일은 시나리오와 상관없이 400 IMAGE_UNREADABLE', async () => {
    fakeState.reset({ capture: 'marked' });
    await expect(fakeApi.createCapture(new Blob([]))).rejects.toMatchObject({
      status: 400,
      code: 'IMAGE_UNREADABLE',
    });
  });
});
