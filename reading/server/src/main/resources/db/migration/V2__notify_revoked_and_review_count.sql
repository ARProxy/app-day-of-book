-- D-I3 (reading/tech/backend-design.md 3.1절 A안, 7.1절 구현 메모)
-- users.notify_revoked_at: 알림 동의 철회 시각. 발송 조건은 notify_time = 지금 AND notify_agreed_at IS NOT NULL AND notify_revoked_at IS NULL.
-- quotes.review_count: 곱씹기를 마친 횟수(생각을 남겼든 건너뛰었든). "N번째로 돌아온 문장" 표시와 곱씹기 완료율(기획 v0.2 8절)의 분모.
-- quotes.last_reviewed_at: 마지막으로 곱씹기를 마친 시각(UTC). "오늘 이미 마쳤는지" 판정에 쓴다.

ALTER TABLE users
    ADD COLUMN notify_revoked_at DATETIME(6) NULL AFTER notify_agreed_at;

ALTER TABLE quotes
    ADD COLUMN review_count     INT         NOT NULL DEFAULT 0 AFTER review_stage,
    ADD COLUMN last_reviewed_at DATETIME(6) NULL AFTER next_review_at;
