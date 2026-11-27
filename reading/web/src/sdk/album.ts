// 앨범 어댑터 (B1 "앨범에서 고르기" → 전자책 스크린샷). 화면은 SDK 패키지를 직접 import 하지 않고 이 파일만 쓴다 (frontend-stack.md 5절).
//
// - SDK 3.11.0 타입 정의: 최상위 `fetchAlbumItems` 는 @deprecated 이고 `Device.getAlbumItems` 를 쓰라고 안내한다 (2026-11-28, node_modules/.d.ts 확인).
//   `Device.getAlbumItems({ types, maxCount, maxWidth, base64 })` → `AlbumItemResponse[]` (`id`, `dataUri`, `type`), "취소하면 빈 배열",
//   `isSupported()` 있음, `@since Toss 5.261.0`.
// - 공식 문서(https://developers-apps-in-toss.toss.im/documentation/common/permission/album , 2026-11-23 확인)의 에러:
//   `NOT_ALLOWED`(권한 없음), `INVALID_REQUEST`, `INVALID_DATA`, `UNSUPPORTED_APP_VERSION`(토스 5.261.0 미만).
//   권한 거부가 `PermissionError` 인스턴스로 오는지 `code: 'NOT_ALLOWED'` 로 오는지 문서가 갈라 말하지 않아 둘 다 받는다 (확인 못함).
// - `dataUri` 의 `data:` 접두사 유무는 카메라와 같은 이유로 `normalizeImageData` 가 둘 다 처리한다 (frontend-stack.md S16).
import { DEFAULT_MAX_WIDTH, normalizeImageData, type CapturedImage } from './camera';

export type AlbumResult =
  | { status: 'ok'; image: CapturedImage }
  /** 사용자가 고르지 않고 닫음 (SDK 가 빈 배열) → B1 로 돌아간다 */
  | { status: 'cancelled' }
  /** 앨범 권한 거부 → 카메라·직접 쓰기 대안 */
  | { status: 'denied'; message: string }
  /** 토스 앱 밖이거나 5.261.0 미만 → 직접 쓰기(B3m) */
  | { status: 'unavailable'; message: string }
  | { status: 'failed'; message: string };

export interface PickFromAlbumOptions {
  maxWidth?: number;
}

/** SDK 를 바꿔 끼울 수 있게 함수만 받는다. 테스트는 가짜를 넣는다 */
export interface AlbumDeps {
  getAlbumItems: (options: {
    types: ['PHOTO'];
    maxCount: 1;
    maxWidth: number;
    base64: boolean;
  }) => Promise<{ id: string; dataUri: string; type: string }[]>;
  isSupported: () => boolean;
  isPermissionError: (error: unknown) => boolean;
}

export const albumMessages = {
  denied: '앨범 권한이 없어요. 사진을 찍거나 직접 쓸 수 있어요.',
  unavailable: '이 토스 앱 버전에서는 앨범을 열 수 없어요.',
  outside: '토스 앱 안에서만 앨범을 쓸 수 있어요.',
  failed: '앨범을 열지 못했어요.',
} as const;

function errorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

async function loadSdkDeps(): Promise<AlbumDeps> {
  const sdk = await import('@apps-in-toss/web-framework');
  const fn = sdk.Device.getAlbumItems;
  return {
    getAlbumItems: (options) => fn(options),
    isSupported: () => (typeof fn.isSupported === 'function' ? fn.isSupported() : true),
    isPermissionError: (error) => error instanceof sdk.PermissionError || errorCode(error) === 'NOT_ALLOWED',
  };
}

/** 앨범에서 사진 한 장을 받는다. 실패는 예외가 아니라 `status` 로 돌려줘 화면이 대안을 고르게 한다 */
export async function pickFromAlbum(
  options: PickFromAlbumOptions = {},
  deps?: AlbumDeps,
): Promise<AlbumResult> {
  let resolved: AlbumDeps;
  try {
    resolved = deps ?? (await loadSdkDeps());
  } catch {
    return { status: 'unavailable', message: albumMessages.outside };
  }

  if (!resolved.isSupported()) {
    return { status: 'unavailable', message: albumMessages.unavailable };
  }

  try {
    const items = await resolved.getAlbumItems({
      types: ['PHOTO'],
      maxCount: 1,
      maxWidth: options.maxWidth ?? DEFAULT_MAX_WIDTH,
      base64: true,
    });
    const first = items[0];
    if (!first) return { status: 'cancelled' };
    if (typeof first.dataUri !== 'string' || first.dataUri.length === 0) {
      return { status: 'failed', message: '사진을 받지 못했어요. 다시 골라 주세요.' };
    }
    return { status: 'ok', image: { id: first.id, ...normalizeImageData(first.dataUri) } };
  } catch (error) {
    if (resolved.isPermissionError(error)) return { status: 'denied', message: albumMessages.denied };
    if (errorCode(error) === 'UNSUPPORTED_APP_VERSION') {
      return { status: 'unavailable', message: albumMessages.unavailable };
    }
    const message = error instanceof Error && error.message ? error.message : albumMessages.failed;
    return { status: 'failed', message };
  }
}
