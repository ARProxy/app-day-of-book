// v0.2(기획 concept.md, 시안 prototype.html) 라우트 표 — 2026-12-01 대표 피드백으로 홈이 home-v3 피드로 바뀌면서
// 옛 홈(D1 "오늘의 문장·곱씹기")·첫 사용자 흐름(A1~A4)·곱씹기(C1~C4)는 실제 라우트(App.tsx)에서 빠졌다.
// 코드는 지우지 않는다(대표가 코드 삭제를 직접 정한다). 옛 흐름 테스트가 이 표로 옛 화면을 단위 검증한다.
import { Navigate, Route, Routes } from 'react-router';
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
import { routes } from './routes';

/** v0.2 전체 라우트 표. 앱은 쓰지 않고 옛 흐름 테스트만 쓴다 */
export function LegacyAppRoutes() {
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
      <Route path="*" element={<Navigate to={routes.home} replace />} />
    </Routes>
  );
}
