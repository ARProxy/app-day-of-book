// ⊕ 와 "친구 연결하기"가 여는 TDS 바텀시트. D-I45 범위에서는 한 줄 "친구 연결은 곧 열려요"만 (시안 ③ 시트는 후속 작업)
import { BottomSheet, Text } from '@toss/tds-mobile';

export const FRIEND_SHEET_MESSAGE = '친구 연결은 곧 열려요';

export function FriendSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <BottomSheet
      open={open}
      onDimmerClick={onClose}
      header={<BottomSheet.Header>친구 연결</BottomSheet.Header>}
      cta={<BottomSheet.CTA onClick={onClose}>알겠어요</BottomSheet.CTA>}
    >
      <div style={{ padding: '4px 24px 8px' }}>
        <Text typography="t5" color="#4e5968">
          {FRIEND_SHEET_MESSAGE}
        </Text>
      </div>
    </BottomSheet>
  );
}
