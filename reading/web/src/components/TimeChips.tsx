// 돌아올 시각 고르기 (시안 A4 `.chips`): 출근길 · 7:30 / 점심 · 12:30 / 자기 전 · 22:30 / 직접 고르기.
// TDS Mobile 에 Chip 이 없어(frontend-stack.md 4절) 시안의 칩을 라디오 그룹으로 직접 만든다. A4(`WelcomeTimeScreen`)와 D4 시각 바꾸기(`NotifyTimeScreen`)가 함께 쓴다.
import { css } from '@emotion/react';
import { useId, useState } from 'react';
import { TextInput } from './TextInput';

export const TIME_PRESETS = [
  { label: '출근길 · 7:30', value: '07:30' },
  { label: '점심 · 12:30', value: '12:30' },
  { label: '자기 전 · 22:30', value: '22:30' },
] as const;

const group = css`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: 0;
`;

const chip = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  height: 40px;
  padding: 0 14px;
  border-radius: 20px;
  border: 1.5px solid #e5e8eb;
  background: #ffffff;
  color: #333d4b;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  user-select: none;
  &:has(input:checked) {
    border-color: #3182f6;
    background: #e8f3ff;
    color: #1b64da;
  }
  &:has(input:focus-visible) {
    outline: 2px solid #3182f6;
    outline-offset: 2px;
  }
  & > input {
    position: absolute;
    opacity: 0;
    inset: 0;
    margin: 0;
    cursor: pointer;
  }
  @media (prefers-color-scheme: dark) {
    border-color: #2c2c35;
    background: #17171c;
    color: #d4d4d8;
    &:has(input:checked) {
      border-color: #8ab4ff;
      background: #1f2a3d;
      color: #8ab4ff;
    }
  }
`;

const custom = css`
  margin-top: 4px;
`;

function isPreset(value: string): boolean {
  return TIME_PRESETS.some((p) => p.value === value);
}

/**
 * `value`는 `HH:mm`. 미리 정한 시각이 아니면 "직접 고르기"가 선택되고 시각 입력칸이 보인다.
 * 입력칸은 `type="time"` — 모바일에서는 기기의 시각 선택기가 뜬다 (토스 앱 안에서 어떻게 보이는지는 미확인).
 */
export function TimeChips({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const name = useId();
  const [customOpen, setCustomOpen] = useState(() => !isPreset(value));
  const customSelected = customOpen || !isPreset(value);

  return (
    <div>
      <fieldset css={group} aria-label="돌아올 시각" disabled={disabled}>
        {TIME_PRESETS.map((p) => (
          <label key={p.value} css={chip}>
            <input
              type="radio"
              name={name}
              value={p.value}
              checked={!customSelected && value === p.value}
              onChange={() => {
                setCustomOpen(false);
                onChange(p.value);
              }}
            />
            {p.label}
          </label>
        ))}
        <label css={chip}>
          <input
            type="radio"
            name={name}
            value="custom"
            checked={customSelected}
            onChange={() => setCustomOpen(true)}
          />
          직접 고르기
        </label>
      </fieldset>
      {customSelected ? (
        <div css={custom}>
          <TextInput
            type="time"
            aria-label="시각 직접 고르기"
            value={value}
            step={60}
            disabled={disabled}
            onChange={(e) => {
              if (e.target.value) onChange(e.target.value);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
