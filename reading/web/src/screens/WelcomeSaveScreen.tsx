// A3 내 문장 첫 저장 권하기 — 시안 prototype.html 의 A3 을 따른다.
// 뒤로 ‹(A2) · "문장일기" / "요즘 마음에 남은 문장이 있어요?" / 설명 / "사진으로 찍기"(B2) · "다른 방법으로"(B1) / CTA "나중에 할게요"(A4)
// 저장 방법을 고르면 "첫 저장 중" 표시를 남겨 B5 "완료"가 홈 대신 A4 로 간다 (흐름도 "B5 → 처음이면 A4", lib/intro.ts).
import { FixedBottomCTA } from '@toss/tds-mobile';
import { useNavigate } from 'react-router';
import { MethodOptions, type MethodOption } from '../components/MethodOptions';
import { ScreenHeader } from '../components/ScreenHeader';
import { startIntroSave } from '../lib/intro';
import { routes, type CaptureMethodState, type CapturePhotoState } from '../app/routes';
import { heading, page, paragraph } from './screenStyles';

export function WelcomeSaveScreen() {
  const navigate = useNavigate();

  const methods: MethodOption[] = [
    {
      icon: '📷',
      title: '사진으로 찍기',
      description: '책 페이지를 찍으면 글자를 읽어 와요',
      go: () => {
        startIntroSave();
        const state: CapturePhotoState = { source: 'camera' };
        navigate(routes.capturePhoto, { state });
      },
    },
    {
      icon: '✎',
      title: '다른 방법으로',
      description: '앨범에서 고르거나 직접 써요',
      go: () => {
        startIntroSave();
        const state: CaptureMethodState = { from: routes.welcomeSave };
        navigate(routes.capture, { state });
      },
    },
  ];

  return (
    <main css={page}>
      <ScreenHeader title="문장일기" onBack={() => navigate(routes.welcomeReflect, { replace: true })} />
      <h2 css={heading}>
        요즘 마음에 남은
        <br />
        문장이 있어요?
      </h2>
      <p css={paragraph}>읽고 있는 책에서 한 문장만 넣어 보세요. 내일 다시 돌아와요.</p>
      <MethodOptions options={methods} />
      <FixedBottomCTA variant="weak" color="dark" onClick={() => navigate(routes.welcomeTime)}>
        나중에 할게요
      </FixedBottomCTA>
    </main>
  );
}
