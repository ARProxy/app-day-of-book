// 화면 주소. 딥링크 `intoss://{appName}/today?quoteId=` 가 `/today` 로 들어오는지는 토스 앱 QR 테스트로 확인한다 (frontend-stack.md S5).
export const routes = {
  home: '/',
  today: '/today', // C1 오늘의 문장 (D-I5b)
  capture: '/capture', // B1 문장 저장 (D-I5b 이후)
  books: '/books', // D3 책별로 보기
  settings: '/settings', // D4 설정
  quote: (id: number) => `/quotes/${id}`, // D2 문장 일기
} as const;
