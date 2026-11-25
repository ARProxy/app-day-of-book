// B1 입력 방법 고르기 — 시안 prototype.html 의 B1 을 따른다.
// 뒤로 ‹(홈) · "문장 저장" / "어떻게 넣을까요?" / 사진으로 찍기 · 앨범에서 고르기 · 직접 쓰기 / "카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요."
// 사진·앨범은 글자 추출(OCR, D-I7·D-I8)이 아직 없어 B2 에서 "준비 중"을 안내한다. 직접 쓰기만 끝까지 저장된다.
import { css } from '@emotion/react';
import { ListRow } from '@toss/tds-mobile';
import { useNavigate } from 'react-router';
import { ScreenHeader } from '../components/ScreenHeader';
import { routes, type CapturePhotoState } from '../app/routes';
import { heading, page, small } from './screenStyles';

const options = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
`;

/** 시안 `.opt` — 회색 둥근 카드 한 줄. 아이콘 상자는 `.opt .ic` */
const option = css`
  background: #f2f4f6;
  border-radius: 16px;
  overflow: hidden;
  @media (prefers-color-scheme: dark) {
    background: #202027;
  }
`;

const icon = css`
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: #ffffff;
  display: grid;
  place-items: center;
  font-size: 20px;
  @media (prefers-color-scheme: dark) {
    background: #17171c;
  }
`;

interface Method {
  icon: string;
  title: string;
  description: string;
  go: () => void;
}

export function CaptureMethodScreen() {
  const navigate = useNavigate();
  const goPhoto = (source: CapturePhotoState['source']) => {
    const state: CapturePhotoState = { source };
    navigate(routes.capturePhoto, { state });
  };

  const methods: Method[] = [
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
      <ScreenHeader title="문장 저장" onBack={() => navigate(routes.home)} />
      <h2 css={heading}>어떻게 넣을까요?</h2>
      <ul css={options}>
        {methods.map((m) => (
          <li key={m.title} css={option}>
            <ListRow
              as="div"
              horizontalPadding="small"
              verticalPadding="large"
              border="none"
              onClick={m.go}
              left={
                <span css={icon} aria-hidden="true">
                  {m.icon}
                </span>
              }
              contents={<ListRow.Texts type="2RowTypeA" top={m.title} bottom={m.description} />}
              withArrow
            />
          </li>
        ))}
      </ul>
      <p css={small}>카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요.</p>
    </main>
  );
}
