-- 독서 앱 서버 초기 스키마 (reading/tech/backend-design.md 4절, v0.1)
-- 시각(DATETIME)은 UTC로 저장한다. 사용자 알림 시각(users.notify_time)과 돌아오는 날(quotes.next_review_at, notifications.send_date)은 Asia/Seoul 기준이다.
-- 문자셋 utf8mb4, 콜레이션 utf8mb4_0900_ai_ci (대표 결정).

CREATE TABLE users (
    id                BIGINT       NOT NULL AUTO_INCREMENT,
    anon_key          VARCHAR(255) NOT NULL,
    toss_user_key     VARCHAR(255) NULL,
    notify_time       TIME         NULL,
    notify_agreed_at  DATETIME(6)  NULL,
    onboarded_at      DATETIME(6)  NULL,
    created_at        DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_anon_key (anon_key),
    KEY idx_users_notify_time (notify_time)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE sessions (
    id          BIGINT      NOT NULL AUTO_INCREMENT,
    user_id     BIGINT      NOT NULL,
    token_hash  CHAR(64)    NOT NULL,
    expires_at  DATETIME(6) NOT NULL,
    created_at  DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uk_sessions_token_hash (token_hash),
    KEY idx_sessions_user_id (user_id),
    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE books (
    id          BIGINT        NOT NULL AUTO_INCREMENT,
    isbn13      CHAR(13)      NULL,
    title       VARCHAR(500)  NOT NULL,
    author      VARCHAR(300)  NULL,
    publisher   VARCHAR(200)  NULL,
    cover_url   VARCHAR(1000) NULL,
    source      VARCHAR(20)   NOT NULL,
    created_at  DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uk_books_isbn13 (isbn13)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE quotes (
    id              BIGINT      NOT NULL AUTO_INCREMENT,
    user_id         BIGINT      NOT NULL,
    book_id         BIGINT      NULL,
    text            TEXT        NOT NULL,
    page            INT         NULL,
    input_type      VARCHAR(20) NOT NULL,
    review_stage    INT         NOT NULL DEFAULT 0,
    next_review_at  DATE        NOT NULL,
    created_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    deleted_at      DATETIME(6) NULL,
    PRIMARY KEY (id),
    KEY idx_quotes_user_next_review (user_id, next_review_at),
    KEY idx_quotes_book_id (book_id),
    CONSTRAINT fk_quotes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_quotes_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE reflections (
    id                     BIGINT      NOT NULL AUTO_INCREMENT,
    quote_id               BIGINT      NOT NULL,
    user_id                BIGINT      NOT NULL,
    body                   TEXT        NOT NULL,
    review_stage_at_write  INT         NOT NULL,
    created_at             DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_reflections_quote_id (quote_id),
    KEY idx_reflections_user_id (user_id),
    CONSTRAINT fk_reflections_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE CASCADE,
    CONSTRAINT fk_reflections_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE quote_prompts (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    quote_id      BIGINT       NOT NULL,
    review_stage  INT          NOT NULL,
    question      TEXT         NOT NULL,
    model         VARCHAR(100) NOT NULL,
    created_at    DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uk_quote_prompts_quote_stage (quote_id, review_stage),
    CONSTRAINT fk_quote_prompts_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE notifications (
    id          BIGINT        NOT NULL AUTO_INCREMENT,
    user_id     BIGINT        NOT NULL,
    quote_id    BIGINT        NULL,
    send_date   DATE          NOT NULL,
    sent_at     DATETIME(6)   NULL,
    status      VARCHAR(20)   NOT NULL,
    error       VARCHAR(1000) NULL,
    created_at  DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uk_notifications_user_send_date (user_id, send_date),
    KEY idx_notifications_quote_id (quote_id),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_notifications_quote FOREIGN KEY (quote_id) REFERENCES quotes (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE captures (
    id                  BIGINT      NOT NULL AUTO_INCREMENT,
    user_id             BIGINT      NOT NULL,
    status              VARCHAR(20) NOT NULL,
    provider            VARCHAR(30) NULL,
    ocr_ms              INT         NULL,
    marked_spans_count  INT         NULL,
    created_at          DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_captures_user_created (user_id, created_at),
    CONSTRAINT fk_captures_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;

CREATE TABLE starter_quotes (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    text         TEXT         NOT NULL,
    author       VARCHAR(200) NOT NULL,
    work         VARCHAR(300) NULL,
    source_note  VARCHAR(500) NULL,
    PRIMARY KEY (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;
