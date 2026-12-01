import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { BookQuotesScreen } from '../screens/BookQuotesScreen';
import { BooksScreen } from '../screens/BooksScreen';
import { CaptureBookScreen } from '../screens/CaptureBookScreen';
import { CaptureDoneScreen } from '../screens/CaptureDoneScreen';
import { CaptureMethodScreen } from '../screens/CaptureMethodScreen';
import { CapturePhotoScreen } from '../screens/CapturePhotoScreen';
import { CaptureSelectScreen } from '../screens/CaptureSelectScreen';
import { CaptureWriteScreen } from '../screens/CaptureWriteScreen';
import { FeedHomeScreen } from '../screens/FeedHomeScreen';
import { NotifyTimeScreen } from '../screens/NotifyTimeScreen';
import { QuoteScreen } from '../screens/QuoteScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { Providers } from './Providers';
import { routes } from './routes';
import { SessionGate } from './SessionGate';

/**
 * 라우트 표 (기획 v0.3, 시안 home-v3.html). `/` 는 글귀 피드 홈.
 * 2026-12-01 대표 피드백으로 옛 홈(D1 오늘의 문장·곱씹기)·첫 사용자 A1~A4·곱씹기 C1~C4 는 여기서 빠졌다 — 코드는 남아 있고
 * 옛 표는 legacyRoutes.tsx. 글귀 저장(B1~B5)·책별 보기·설정·문장 일기는 다음 조각이 새 홈에 이을 때까지 주소로만 남긴다
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path={routes.home} element={<FeedHomeScreen />} />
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
