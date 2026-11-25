// 켜기/끄기 스위치 (시안 D4 `.switch`). TDS Mobile 에 Switch 가 있는지와 props 는 컨테이너 밖에서 확인할 수 없어(node_modules 가 Mac 에 없다)
// 접근성 표준(role="switch")으로 가볍게 만들었다. TDS Switch 의 props 를 확인하면 이 파일만 바꾼다 (frontend-stack.md 13절).
import { css } from '@emotion/react';

const track = css`
  position: relative;
  width: 50px;
  height: 30px;
  border-radius: 15px;
  border: 0;
  padding: 0;
  background: #d1d6db;
  transition: background 0.15s;
  cursor: pointer;
  -webkit-appearance: none;
  appearance: none;
  flex: 0 0 auto;
  &[aria-checked='true'] {
    background: #3182f6;
  }
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
  &::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    transition: transform 0.15s;
  }
  &[aria-checked='true']::after {
    transform: translateX(20px);
  }
  @media (prefers-color-scheme: dark) {
    background: #3a3a44;
  }
`;

export function ToggleSwitch({
  checked,
  onChange,
  disabled,
  'aria-label': ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  'aria-label': string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      css={track}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  );
}
