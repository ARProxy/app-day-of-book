import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { BookQuotesScreen } from '../screens/BookQuotesScreen';
import { BooksScreen } from '../screens/BooksScreen';
import { CaptureBookScreen } from '../screens/CaptureBookScreen';
import { CaptureDoneScreen } from '../screens/CaptureDoneScreen';
import { CaptureMethodScreen } from '../screens/CaptureMethodScreen';
import { CapturePhotoScreen } from '../screens/CapturePhotoScreen';
import { CaptureSelectScreen } from '../screens/CaptureSelectScreen';
import { CaptureWriteScreen } from '../screens/CaptureWriteScreen';
import { DoneScreen } from '../screens/DoneScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { NotifyTimeScreen } from '../screens/NotifyTimeScreen';
import { QuoteScreen } from '../screens/QuoteScreen';
import { ReflectScreen } from '../screens/ReflectScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { TimelineScreen } from '../screens/TimelineScreen';
import { TodayScreen } from '../screens/TodayScreen';
import { WelcomeReflectScreen } from '../screens/WelcomeReflectScreen';
import { WelcomeSaveScreen } from '../screens/WelcomeSaveScreen';
import { WelcomeScreen } from '../screens/WelcomeScreen';
import { WelcomeTimeScreen } from '../screens/WelcomeTimeScreen';
import { Providers } from './Providers';
import { routes } from './routes';
import { SessionGate } from './SessionGate';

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
      <Route path={routes.captureSelect} element={<CaptureSelectScreen />} />
      <Route path={routes.captureWrite} element={<CaptureWriteScreen />} />
      <Route path={routes.captureBook} element={<CaptureBookScreen />} />
      <Route path={routes.captureDone} element={<CaptureDoneScreen />} />
      <Route path={routes.books} element={<BooksScreen />} />
      <Route path="/books/:bookId" element={<BookQuotesScreen />} />
      <Route path={routes.settings} element={<SettingsScreen />} />
      <Route path={routes.settingsTime} element={<NotifyTimeScreen />} />
      <Route path="/quotes/:id" element={<QuoteScreen />} />
      <Route path={routes.welcome} element={<WelcomeScreen />} />
      <Route path={routes.welcomeReflect} element={<WelcomeReflectScreen />} />
      <Route path={routes.welcomeSave} element={<WelcomeSaveScreen />} />
      <Route path={routes.welcomeTime} element={<WelcomeTimeScreen />} />
      {/* A5 알림 동의 창은 토스 앱이 띄운다 (WelcomeTimeScreen → sdk/notification.ts) */}
      <Route path="*" element={<Navigate to={routes.home} replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <Providers>
      {/* 세션(anonKey 교환)이 준비된 뒤에만 화면을 연다. 테스트는 AppRoutes 를 바로 그린다 */}
      <SessionGate>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </SessionGate>
    </Providers>
  );
}
