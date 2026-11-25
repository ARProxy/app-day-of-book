// D-I5b 에서 채울 화면의 자리. 홈에서 이동이 되는지만 보여 준다.
import { css } from '@emotion/react';
import { Button, Text } from '@toss/tds-mobile';
import { useNavigate } from 'react-router';
import { routes } from '../app/routes';

const wrap = css`
  display: grid;
  gap: 16px;
  place-items: center;
  padding: 80px 20px;
  text-align: center;
`;

export function PlaceholderScreen({ title, code }: { title: string; code: string }) {
  const navigate = useNavigate();
  return (
    <main css={wrap}>
      <Text typography="t4" fontWeight="bold">
        {title}
      </Text>
      <Text typography="t6" color="#8b95a1">
        {code} 화면은 다음 조각에서 만들어요.
      </Text>
      <Button size="medium" variant="weak" onClick={() => navigate(routes.home)}>
        홈으로
      </Button>
    </main>
  );
}
