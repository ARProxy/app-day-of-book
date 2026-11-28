// 카메라 어댑터. 화면은 SDK 패키지를 직접 import 하지 않고 이 파일만 쓴다 (frontend-stack.md 5절 SDK 어댑터 원칙).
//
// - SDK 3.11.0 타입 정의에서 최상위 `openCamera` 는 @deprecated 이고 `Device.openCamera` 를 쓰라고 안내한다 (2026-11-25, node_modules/.d.ts 확인).
// - `base64: true` 결과 `dataUri` 가 `data:...;base64,` 접두사를 갖는지 문서로 확정하지 못했다 (frontend-stack.md 8절 S16).
//   그래서 접두사가 있으면 떼고 없으면 그대로 쓰는 `normalizeImageData` 를 거친다. 토스 앱 실측으로 확정한다.
// - SDK 는 토스 앱 밖(브라우저·jsdom)에서 로드가 실패할 수 있어 기본 의존성을 동적 import 로 늦게 가져온다.

export interface NormalizedImage {
  /** 접두사를 뗀 순수 base64 */
  base64: string;
  /** 접두사에서 읽은 MIME. 없으면 기본값 */
  mimeType: string;
  /** 항상 `data:<mime>;base64,<base64>` 형태 */
  dataUri: string;
}

export interface CapturedImage extends NormalizedImage {
  id: string;
}

export type CameraResult =
  | { status: 'ok'; image: CapturedImage }
  /** 사용자가 권한을 거부함 → 앨범·직접 쓰기 대안을 보인다 */
  | { status: 'denied'; message: string }
  /** 토스 앱 밖이거나 구버전 → 직접 쓰기(B3m) */
  | { status: 'unavailable'; message: string }
  /** 사용자가 촬영을 취소하거나 알 수 없는 실패 */
  | { status: 'failed'; message: string };

export interface TakePhotoOptions {
  /** 서버 전처리가 장축 2,000px 이므로 그 이상은 전송량만 늘린다 (frontend-stack.md 3절 제약 1) */
  maxWidth?: number;
}

/** SDK 를 바꿔 끼울 수 있게 함수만 받는다. 테스트는 가짜를 넣는다 */
export interface CameraDeps {
  openCamera: (options: { base64: boolean; maxWidth: number }) => Promise<{ id: string; dataUri: string }>;
  isSupported: () => boolean;
  isPermissionError: (error: unknown) => boolean;
}

export const DEFAULT_MAX_WIDTH = 2000;
const DEFAULT_MIME = 'image/jpeg';

// RFC 2397: `data:[<mediatype>][;<param>=<value>]*[;base64],<data>`. `;base64` 가 없으면 data 는 퍼센트 인코딩된 바이트다.
const DATA_URI_RE = /^data:([^;,]*)((?:;[^;,]*)*),(.*)$/s;

/** 퍼센트 인코딩된 바이트 문자열을 base64 로. 영상 바이트는 UTF-8 이 아니므로 decodeURIComponent 를 쓰지 않는다 */
function percentEncodedToBase64(data: string): string {
  const binary = data.replace(/%([0-9A-Fa-f]{2})/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
  return btoa(binary);
}

/**
 * SDK 가 준 문자열을 `{ base64, mimeType, dataUri }` 로 정리한다.
 * - `data:image/png;base64,AAAA` → base64 `AAAA`, mime `image/png`
 * - `data:image/png,%89PNG` (`;base64` 없음) → 퍼센트 인코딩을 풀어 base64 로 바꾼다 (D-I5a 리뷰 권고 c)
 * - `AAAA` (접두사 없음) → base64 `AAAA`, mime 기본값, dataUri 를 새로 만든다
 */
export function normalizeImageData(raw: string, fallbackMime: string = DEFAULT_MIME): NormalizedImage {
  const trimmed = raw.trim();
  const match = DATA_URI_RE.exec(trimmed);
  if (match) {
    const mimeType = match[1] && match[1].length > 0 ? match[1] : fallbackMime;
    const params = (match[2] ?? '').split(';').filter(Boolean);
    const payload = match[3] ?? '';
    const base64 = params.some((p) => p.toLowerCase() === 'base64')
      ? payload.replace(/\s+/g, '')
      : percentEncodedToBase64(payload);
    return { base64, mimeType, dataUri: `data:${mimeType};base64,${base64}` };
  }
  const base64 = trimmed.replace(/\s+/g, '');
  return { base64, mimeType: fallbackMime, dataUri: `data:${fallbackMime};base64,${base64}` };
}

/** 업로드용 Blob. `fetch(dataUri)` 대신 atob 로 바로 풀어 환경 차이를 줄인다 */
export function imageToBlob(image: NormalizedImage): Blob {
  const binary = atob(image.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: image.mimeType });
}

async function loadSdkDeps(): Promise<CameraDeps> {
  const sdk = await import('@apps-in-toss/web-framework');
  const fn = sdk.Device.openCamera as typeof sdk.Device.openCamera & { isSupported?: () => boolean };
  return {
    openCamera: (options) => fn(options),
    isSupported: () => (typeof fn.isSupported === 'function' ? fn.isSupported() : true),
    isPermissionError: (error) => error instanceof sdk.OpenCameraPermissionError,
  };
}

/**
 * 카메라를 열어 사진 한 장을 받는다. 실패는 예외가 아니라 `status` 로 돌려줘 화면이 대안을 고르게 한다.
 * 권한 안내는 B1(CaptureMethodScreen)의 작은 글 "카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요. 사진은 글자를 읽는 데만 쓰고 저장하지 않아요."가
 * 맡고, B2(CapturePhotoScreen)가 들어오자마자 이 함수를 부른다. 받은 사진은 서버로 보내 글자만 읽고 화면에 그리거나 저장하지 않는다.
 */
export async function takePhoto(options: TakePhotoOptions = {}, deps?: CameraDeps): Promise<CameraResult> {
  let resolved: CameraDeps;
  try {
    resolved = deps ?? (await loadSdkDeps());
  } catch {
    return { status: 'unavailable', message: '토스 앱 안에서만 카메라를 쓸 수 있어요.' };
  }

  if (!resolved.isSupported()) {
    return { status: 'unavailable', message: '이 토스 앱 버전에서는 카메라를 쓸 수 없어요.' };
  }

  try {
    const result = await resolved.openCamera({
      base64: true,
      maxWidth: options.maxWidth ?? DEFAULT_MAX_WIDTH,
    });
    if (!result || typeof result.dataUri !== 'string' || result.dataUri.length === 0) {
      return { status: 'failed', message: '사진을 받지 못했어요. 다시 찍어 주세요.' };
    }
    return { status: 'ok', image: { id: result.id, ...normalizeImageData(result.dataUri) } };
  } catch (error) {
    if (resolved.isPermissionError(error)) {
      return { status: 'denied', message: '카메라 권한이 없어요. 앨범에서 고르거나 직접 쓸 수 있어요.' };
    }
    const message = error instanceof Error && error.message ? error.message : '카메라를 열지 못했어요.';
    return { status: 'failed', message };
  }
}
