import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { HomeScreen } from '../screens/HomeScreen';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';
import { Providers } from './Providers';
import { routes } from './routes';

/** 라우트 표. 피처 주소(딥링크)와 1:1 로 맞춘다 (운영 가이드의 `<Route>` 예시 형식) */
export function AppRoutes() {
  return (
    <Routes>
      <Route path={routes.home} element={<HomeScreen />} />
      <Route path={routes.today} element={<PlaceholderScreen title="오늘의 문장" code="C1" />} />
      <Route path={routes.capture} element={<PlaceholderScreen title="문장 저장" code="B1" />} />
      <Route path={routes.books} element={<PlaceholderScreen title="책별로 보기" code="D3" />} />
      <Route path={routes.settings} element={<PlaceholderScreen title="설정" code="D4" />} />
      <Route path="/quotes/:id" element={<PlaceholderScreen title="문장 일기" code="D2" />} />
      <Route path="*" element={<Navigate to={routes.home} replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <Providers>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </Providers>
  );
}
