// B2 사진·스크린샷 입력 — 글자 추출(OCR)은 D-I7·D-I8 에서 붙는다. 그때까지 이 화면은 "준비 중"만 안내한다 (백로그 D-I5c 가 허락한 유일한 "준비 중").
// 시안 B2 의 버튼 "직접 쓸게요"로 B3m 에 갈 수 있고, 뒤로 ‹ 는 B1 이다. 카메라·앨범 권한은 아직 묻지 않는다.
import { FixedBottomCTA } from '@toss/tds-mobile';
import { useLocation, useNavigate } from 'react-router';
import { ScreenHeader } from '../components/ScreenHeader';
import { routes, type CapturePhotoState } from '../app/routes';
import { center, heading, page, paragraph } from './screenStyles';

function readSource(value: unknown): CapturePhotoState['source'] | null {
  if (typeof value !== 'object' || value === null) return null;
  const source = (value as Partial<CapturePhotoState>).source;
  return source === 'camera' || source === 'album' ? source : null;
}

export function CapturePhotoScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const source = readSource(location.state);

  const title = source === 'album' ? '스크린샷으로 넣기는 준비 중이에요' : '사진으로 넣기는 준비 중이에요';

  return (
    <main css={page}>
      <ScreenHeader title="문장 저장" onBack={() => navigate(routes.capture, { replace: true })} />
      <h2 css={[heading, center]}>{title}</h2>
      <p css={[paragraph, center]}>
        책 페이지를 찍거나 스크린샷을 고르면 글자를 읽어 오는 기능을 만들고 있어요.
        <br />
        지금은 직접 써서 저장할 수 있어요.
      </p>
      <FixedBottomCTA onClick={() => navigate(routes.captureWrite, { replace: true })}>
        직접 쓸게요
      </FixedBottomCTA>
    </main>
  );
}
