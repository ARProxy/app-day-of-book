// 시안 `.opt` — 아이콘 + 제목 + 설명이 있는 회색 둥근 카드 줄 목록. B1 입력 방법 고르기와 A3 첫 저장 권하기가 함께 쓴다.
// 줄 자체는 TDS ListRow, 바깥 카드 모양만 시안을 따른다.
import { css } from '@emotion/react';
import { ListRow } from '@toss/tds-mobile';

const options = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
`;

const option = css`
  background: #f2f4f6;
  border-radius: 16px;
  overflow: hidden;
  @media (prefers-color-scheme: dark) {
    background: #202027;
  }
`;

/** 시안 `.opt .ic` */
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

export interface MethodOption {
  icon: string;
  title: string;
  description: string;
  go: () => void;
}

export function MethodOptions({ options: items }: { options: MethodOption[] }) {
  return (
    <ul css={options}>
      {items.map((m) => (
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
  );
}
