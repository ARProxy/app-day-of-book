package com.fold8.reading.capture;

import com.fold8.reading.capture.OcrClient.OcrImage;
import com.fold8.reading.capture.OcrClient.OcrResult;
import com.fold8.reading.capture.detect.ImageBytes;
import com.fold8.reading.capture.detect.MarkedWord;
import com.fold8.reading.common.ApiException;
import com.fold8.reading.common.KoreaTime;
import com.fold8.reading.user.User;
import com.fold8.reading.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

/**
 * 글귀 사진 처리 (backend-design.md 6절): 크기·횟수 제한 → 전처리(장축 축소) → OCR → 표시 감지·겹침 → 구간 묶기.
 *
 * <p><b>저장하지 않는 것</b>(9절 표): 원본 이미지, 줄인 이미지, OCR 전체 글. 모두 이 메서드의 지역 변수로만 살고 응답 뒤 버려진다.
 * {@code captures}에는 상태·OCR 서비스 이름·OCR 시간·구간 수만 남긴다 (비용·품질 측정, 하루 한도 계산).
 *
 * <p>트랜잭션을 걸지 않는다: OCR 호출(초 단위)이 DB 연결을 붙잡지 않게. 통계 행 저장은 {@code save} 자체의 트랜잭션으로 충분하다.
 * 하루 한도 검사와 행 저장 사이에 동시 요청이 끼면 한도를 한두 장 넘길 수 있다 — 비용 보호 목적이라 감수한다(서버 1대, 1인 운영).
 */
@Service
public class CaptureService {

	public static final String IMAGE_TOO_LARGE = "IMAGE_TOO_LARGE";
	public static final String IMAGE_UNREADABLE = "IMAGE_UNREADABLE";
	public static final String CAPTURE_LIMIT_EXCEEDED = "CAPTURE_LIMIT_EXCEEDED";

	private static final Logger log = LoggerFactory.getLogger(CaptureService.class);

	private final CaptureRepository captures;
	private final UserRepository users;
	private final ImagePreparer preparer;
	private final OcrClient ocr;
	private final MarkFinder marks;
	private final CaptureProperties properties;
	private final Clock clock;

	public CaptureService(CaptureRepository captures, UserRepository users, ImagePreparer preparer, OcrClient ocr,
			MarkFinder marks, CaptureProperties properties, Clock clock) {
		this.captures = captures;
		this.users = users;
		this.preparer = preparer;
		this.ocr = ocr;
		this.marks = marks;
		this.properties = properties;
		this.clock = clock;
	}

	/**
	 * @param image 업로드 원본 바이트
	 * @throws ApiException 413 {@code IMAGE_TOO_LARGE}(바이트·픽셀 상한), 429 {@code CAPTURE_LIMIT_EXCEEDED}(하루 한도),
	 *                      400 {@code IMAGE_UNREADABLE}(빈 파일, 지원하지 않는 형식, 깨진 파일)
	 */
	public CaptureResponse capture(Long userId, byte[] image) {
		if (image == null || image.length == 0) {
			throw ApiException.badRequest(IMAGE_UNREADABLE, "이미지 파일이 비어 있습니다.");
		}
		if (image.length > properties.maxImageBytes().toBytes()) {
			throw ApiException.payloadTooLarge(IMAGE_TOO_LARGE,
					"이미지는 " + properties.maxImageBytes().toMegabytes() + "MB까지 올릴 수 있습니다.");
		}
		Instant since = KoreaTime.startOfDay(KoreaTime.today(clock));
		if (captures.countByUserIdAndCreatedAtGreaterThanEqual(userId, since) >= properties.dailyLimit()) {
			throw ApiException.tooManyRequests(CAPTURE_LIMIT_EXCEEDED,
					"오늘은 사진을 " + properties.dailyLimit() + "장까지 읽을 수 있어요. 내일 다시 시도해 주세요.");
		}

		ImagePreparer.Prepared prepared;
		try {
			prepared = preparer.prepare(image);
		}
		catch (ImageBytes.ImageTooLargeException e) {
			throw ApiException.payloadTooLarge(IMAGE_TOO_LARGE, "이미지 해상도가 너무 큽니다.");
		}
		catch (IllegalArgumentException e) {
			throw ApiException.badRequest(IMAGE_UNREADABLE, "이미지를 읽을 수 없습니다. JPEG나 PNG 파일을 올려 주세요.");
		}

		User user = users.findById(userId).orElseThrow();
		long started = System.nanoTime();
		OcrResult result;
		try {
			result = ocr.recognize(new OcrImage(prepared.bytes(), prepared.mediaType(), prepared.width(), prepared.height()));
		}
		catch (RuntimeException e) {
			// 실패한 호출도 비용이 들었으므로 하루 한도에 센다
			captures.save(new Capture(user, CaptureStatus.FAILED, ocr.provider(), elapsedMs(started), null));
			throw e;
		}
		int ocrMs = elapsedMs(started);

		List<MarkedWord> marked = marks.find(prepared.image(), result.words());
		CaptureText.Built built = CaptureText.build(result.lines(), marked);
		Capture saved = captures.save(new Capture(user, CaptureStatus.SUCCEEDED, ocr.provider(), ocrMs, built.spans().size()));
		log.info("capture id={} original={}x{} prepared={}x{} scaled={} words={} marked={} spans={} ocrMs={}", saved.getId(),
				prepared.originalWidth(), prepared.originalHeight(), prepared.width(), prepared.height(), prepared.scaled(),
				result.words().size(), marked.size(), built.spans().size(), ocrMs);
		return new CaptureResponse(saved.getId(), built.text(), built.spans());
	}

	private static int elapsedMs(long startedNanos) {
		return (int) Math.min(Integer.MAX_VALUE, (System.nanoTime() - startedNanos) / 1_000_000L);
	}

}
