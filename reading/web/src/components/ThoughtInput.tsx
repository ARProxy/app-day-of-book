// 생각 입력칸 (시안 C2 `textarea`). TDS `TextArea`·`TextField` 는 jsdom 에서 내부 컴포넌트가 undefined 로 렌더가 깨져
// (2026-11-25 D-I5b, "Element type is invalid", TDS 번들 안) 테스트가 불가능했다. 토스 앱 안에서 되는지도 확인하지 못해
// 시안의 textarea 모양을 그대로 옮긴 입력칸을 쓴다. TDS 가 고쳐지면(frontend-stack.md T6) 이 파일만 TDS 로 바꾼다.
import { css } from '@emotion/react';
import type { TextareaHTMLAttributes } from 'react';

const area = css`
  width: 100%;
  min-height: 96px;
  resize: none;
  border: 1.5px solid #e5e8eb;
  border-radius: 14px;
  padding: 14px;
  font:
    16px/1.55 'Apple SD Gothic Neo',
    'Noto Sans KR',
    system-ui,
    sans-serif;
  color: #191f28;
  background: #ffffff;
  -webkit-appearance: none;
  appearance: none;
  &:focus {
    border-color: #3182f6;
    outline: none;
  }
  &:disabled {
    opacity: 0.6;
  }
  @media (prefers-color-scheme: dark) {
    border-color: #2c2c35;
    color: #e4e4e7;
    background: #17171c;
  }
`;

export function ThoughtInput(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea css={area} {...props} />;
}
