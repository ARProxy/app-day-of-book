// B2 글자 추출 — 시안 prototype.html 의 B2 를 따른다.
// 뒤로 ‹(B1) · "문장 저장" / "글자를 읽고 있어요" / 사진 자리(스캔 선) / "몇 초면 끝나요." / 아래 "직접 쓸게요"(B3m)
// 흐름: 들어오면 바로 카메라(사진) 또는 앨범(스크린샷)을 열고(lib/imageFlow.ts) → 받은 사진을 `POST /api/captures` 로 올리고
// → 전체 글 + 표시된 구간 후보를 B3(문장 고르기)로 넘긴다. 이미지는 이 화면의 React 상태에만 있고 업로드 뒤 버린다.
// 시안 B2 의 "다 읽었어요 (시안용)" 버튼은 시안 전용이라 없다 — 읽기가 끝나면 B3 로 저절로 넘어간다.
// 안 될 때(권한 거부·토스 앱 밖·취소·서버 오류·10초 초과): 그 자리에서 이유를 보이고 "다시 시도"와 "직접 쓸게요"를 둔다. 취소는 B1 로.
import { css, keyframes } from '@emotion/react';
import { Button, Text } from '@toss/tds-mobile';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { apiErrorCodes, isApiError } from '../api/client';
import { useCaptureMutation } from '../api/queries';
import { ScreenHeader } from '../components/ScreenHeader';
import { pickImage, type ImageSource } from '../lib/imageFlow';
import { imageToBlob } from '../sdk/camera';
import { routes, type CapturePhotoState, type CaptureSelectState } from '../app/routes';
import { center, heading, page, small } from './screenStyles';

function readSource(value: unknown): ImageSource | null {
  if (typeof value !== 'object' || value === null) return null;
  const source = (value as Partial<CapturePhotoState>).source;
  return source === 'camera' || source === 'album' ? source : null;
}

const scan = keyframes`
  0% { top: 8%; }
  100% { top: 88%; }
`;

/** 시안 `.photo` + `.scan` — 사진 자리와 위아래로 움직이는 읽기 선. 사진 자체는 보이지 않는다(저장·표시하지 않음) */
const photo = css`
  position: relative;
  height: 260px;
  border-radius: 16px;
  background: linear-gradient(180deg, #e9ecf0, #d9dee4);
  overflow: hidden;
  @media (prefers-color-scheme: dark) {
    background: linear-gradient(180deg, #26262d, #1b1b21);
  }
`;

const scanLine = css`
  position: absolute;
  left: 6%;
  right: 6%;
  height: 2px;
  background: #3182f6;
  box-shadow: 0 0 12px #3182f6;
  animation: ${scan} 1.6s ease-in-out infinite alternate;
`;

const actions = css`
  display: grid;
  gap: 10px;
  padding-top: 8px;
`;

/** 아래 고정 "직접 쓸게요" (시안 B2 `.btn.ghost`). TDS FixedBottomCTA 는 파란 주 버튼이라 B4 와 같이 Button(weak·dark)을 아래에 고정한다 */
const bottom = css`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 12px 20px calc(22px + env(safe-area-inset-bottom));
  background: #ffffff;
  @media (prefers-color-scheme: dark) {
    background: #101013;
  }
`;

type Phase =
  /** 카메라·앨범이 열려 있다 */
  | { kind: 'picking' }
  /** 사진을 올려 글자를 읽는 중 */
  | { kind: 'reading' }
  /** 못 받았거나 못 읽었다. `retry` 가 true 면 "다시 시도"를 보인다 */
  | { kind: 'failed'; title: string; description: string; retry: boolean };

const sourceLabel: Record<ImageSource, string> = { camera: '사진', album: '스크린샷' };

/** 서버·시간 오류를 사용자 문구로. 코드별 분기는 apiErrorCodes 로만 (화면에 영어 코드가 보이지 않게) */
function describeCaptureError(error: unknown): { description: string; retry: boolean } {
  if (isApiError(error, apiErrorCodes.timeout)) {
    return {
      description: '글자를 읽는 데 시간이 오래 걸려요. 다시 시도하거나 직접 쓸 수 있어요.',
      retry: true,
    };
  }
  if (isApiError(error, apiErrorCodes.imageTooLarge)) {
    return { description: '사진이 너무 커요. 다른 사진을 고르거나 직접 쓸 수 있어요.', retry: true };
  }
  if (isApiError(error, apiErrorCodes.captureLimitExceeded)) {
    return {
      description: '오늘 읽을 수 있는 사진을 모두 썼어요. 내일 다시 하거나 직접 쓸 수 있어요.',
      retry: false,
    };
  }
  if (isApiError(error, apiErrorCodes.imageUnreadable)) {
    return { description: '이 사진은 읽을 수 없어요. 다른 사진을 고르거나 직접 쓸 수 있어요.', retry: true };
  }
  return { description: '잠시 뒤 다시 시도하거나 직접 쓸 수 있어요.', retry: true };
}

export function CapturePhotoScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const source = readSource(location.state);

  useEffect(() => {
    // 어느 방법인지 없이 들어오면(새로 고침 등) B1 로 보낸다 — 막다른 곳 없음
    if (!source) navigate(routes.capture, { replace: true });
  }, [source, navigate]);

  if (!source) return null;
  return <PhotoReader source={source} />;
}

function PhotoReader({ source }: { source: ImageSource }) {
  const navigate = useNavigate();
  const capture = useCaptureMutation();
  const [phase, setPhase] = useState<Phase>({ kind: 'picking' });
  // 한 번 들어올 때 카메라·앨범을 한 번만 연다 (StrictMode 의 이중 effect 와 재렌더에서 두 번 열리지 않게)
  const started = useRef(false);
  const inputType: CaptureSelectState['inputType'] = source === 'album' ? 'SCREENSHOT' : 'PHOTO';
  const noun = sourceLabel[source];

  const run = useCallback(async () => {
    setPhase({ kind: 'picking' });
    const picked = await pickImage(source);
    if (picked.status === 'cancelled') {
      navigate(routes.capture, { replace: true });
      return;
    }
    if (picked.status !== 'ok') {
      setPhase({
        kind: 'failed',
        title: `${noun}을 받지 못했어요`,
        description: picked.message,
        retry: picked.status !== 'unavailable',
      });
      return;
    }
    setPhase({ kind: 'reading' });
    try {
      const result = await capture.mutateAsync(imageToBlob(picked.image));
      const state: CaptureSelectState = { capture: result, inputType };
      // replace: B3 에서 기기 뒤로가기를 하면 카메라가 다시 열리는 B2 가 아니라 B1 로 간다
      navigate(routes.captureSelect, { state, replace: true });
    } catch (error) {
      const { description, retry } = describeCaptureError(error);
      setPhase({ kind: 'failed', title: '글자를 읽지 못했어요', description, retry });
    }
  }, [source, noun, inputType, capture, navigate]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
  }, [run]);

  const goWrite = () => navigate(routes.captureWrite, { replace: true });
  const goBack = () => navigate(routes.capture, { replace: true });

  if (phase.kind === 'failed') {
    return (
      <main css={page}>
        <ScreenHeader title="문장 저장" onBack={goBack} />
        <h2 css={[heading, center]}>{phase.title}</h2>
        <p css={[small, center]} role="alert" style={{ fontSize: 15 }}>
          {phase.description}
        </p>
        <div css={actions}>
          {phase.retry ? (
            <Button size="large" display="full" onClick={() => void run()}>
              다시 시도
            </Button>
          ) : null}
          <Button size="large" display="full" variant="weak" color="dark" onClick={goWrite}>
            직접 쓸게요
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main css={page}>
      <ScreenHeader title="문장 저장" onBack={goBack} />
      <h2 css={[heading, center]}>
        {phase.kind === 'picking' ? `${noun}을 고르고 있어요` : '글자를 읽고 있어요'}
      </h2>
      <div
        css={photo}
        role="status"
        aria-live="polite"
        aria-label={phase.kind === 'picking' ? `${noun} 고르는 중` : '글자 읽는 중'}
      >
        {phase.kind === 'reading' ? <div css={scanLine} /> : null}
      </div>
      <Text typography="t6" color="#8b95a1" textAlign="center">
        {phase.kind === 'picking' ? `${noun}을 고르면 글자를 읽어 와요.` : '몇 초면 끝나요.'}
      </Text>
      <div css={bottom}>
        <Button size="large" display="full" variant="weak" color="dark" onClick={goWrite}>
          직접 쓸게요
        </Button>
      </div>
    </main>
  );
}
