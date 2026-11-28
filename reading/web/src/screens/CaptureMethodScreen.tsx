// B1 입력 방법 고르기 — 시안 prototype.html 의 B1 을 따른다.
// 뒤로 ‹(홈. A3 에서 왔으면 A3) · "문장 저장" / "어떻게 넣을까요?" / 사진으로 찍기 · 앨범에서 고르기 · 직접 쓰기
// / 작은 글 "카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요. 사진은 글자를 읽는 데만 쓰고 저장하지 않아요."
// 사진·앨범은 B2(CapturePhotoScreen)에서 카메라·앨범을 열고 서버에 글자 추출을 맡긴다 (POST /api/captures, D-I32).
// "저장하지 않아요"는 서버가 원본 이미지·전체 글을 저장하지 않는다는 사실(backend-design.md 2·9절, D-I8 테스트)에 맞춘 문구다 (design/decisions.md D-E9).
import { useLocation, useNavigate } from 'react-router';
import { MethodOptions, type MethodOption } from '../components/MethodOptions';
import { ScreenHeader } from '../components/ScreenHeader';
import { routes, type CaptureMethodState, type CapturePhotoState } from '../app/routes';
import { heading, page, small } from './screenStyles';

function readFrom(value: unknown): string {
  if (typeof value !== 'object' || value === null) return routes.home;
  const from = (value as Partial<CaptureMethodState>).from;
  return typeof from === 'string' && from.startsWith('/') ? from : routes.home;
}

export function CaptureMethodScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = readFrom(location.state);
  const goPhoto = (source: CapturePhotoState['source']) => {
    const state: CapturePhotoState = { source };
    navigate(routes.capturePhoto, { state });
  };

  const methods: MethodOption[] = [
    { icon: '📷', title: '사진으로 찍기', description: '종이책 페이지', go: () => goPhoto('camera') },
    {
      icon: '🖼',
      title: '앨범에서 고르기',
      description: '전자책 스크린샷, 찍어 둔 사진',
      go: () => goPhoto('album'),
    },
    {
      icon: '✎',
      title: '직접 쓰기',
      description: '짧은 문장이라면',
      go: () => navigate(routes.captureWrite),
    },
  ];

  return (
    <main css={page}>
      <ScreenHeader title="문장 저장" onBack={() => navigate(from)} />
      <h2 css={heading}>어떻게 넣을까요?</h2>
      <MethodOptions options={methods} />
      <p css={small}>
        카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요. 사진은 글자를 읽는 데만 쓰고 저장하지 않아요.
      </p>
    </main>
  );
}
