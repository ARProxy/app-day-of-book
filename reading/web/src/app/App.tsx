import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { CaptureBookScreen } from '../screens/CaptureBookScreen';
import { CaptureDoneScreen } from '../screens/CaptureDoneScreen';
import { CaptureMethodScreen } from '../screens/CaptureMethodScreen';
import { CapturePhotoScreen } from '../screens/CapturePhotoScreen';
import { CaptureWriteScreen } from '../screens/CaptureWriteScreen';
import { DoneScreen } from '../screens/DoneScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';
import { ReflectScreen } from '../screens/ReflectScreen';
import { TimelineScreen } from '../screens/TimelineScreen';
import { TodayScreen } from '../screens/TodayScreen';
import { Providers } from './Providers';
import { routes } from './routes';

/** 라우트 표. 피처 주소(딥링크)와 1:1 로 맞춘다 (운영 가이드의 `<Route>` 예시 형식) */
export function AppRoutes() {
  return (
    <Routes>
      <Route path={routes.home} element={<HomeScreen />} />
      <Route path={routes.today} element={<TodayScreen />} />
      <Route path={routes.reflect} element={<ReflectScreen />} />
      <Route path={routes.timeline} element={<TimelineScreen />} />
      <Route path={routes.done} element={<DoneScreen />} />
      <Route path={routes.capture} element={<CaptureMethodScreen />} />
      <Route path={routes.capturePhoto} element={<CapturePhotoScreen />} />
      <Route path={routes.captureWrite} element={<CaptureWriteScreen />} />
      <Route path={routes.captureBook} element={<CaptureBookScreen />} />
      <Route path={routes.captureDone} element={<CaptureDoneScreen />} />
      {/* 아래는 D-I5d(D2~D4, A 화면)에서 채운다 */}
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
