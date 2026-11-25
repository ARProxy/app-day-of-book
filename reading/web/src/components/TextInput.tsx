// 한 줄 입력칸 (시안 B4 `input[type=text]`·`input[type=number]`). TDS `TextField` 가 jsdom 에서 렌더가 깨져(ThoughtInput 과 같은 이유, frontend-stack.md T6)
// 시안의 입력칸 모양을 그대로 옮겼다. TDS 가 고쳐지면 이 파일만 TDS 로 바꾼다.
import { css } from '@emotion/react';
import type { InputHTMLAttributes } from 'react';

const field = css`
  width: 100%;
  height: 52px;
  border: 1.5px solid #e5e8eb;
  border-radius: 14px;
  padding: 0 14px;
  font:
    16px 'Apple SD Gothic Neo',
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

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input css={field} {...props} />;
}
