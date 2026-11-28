package com.fold8.reading.capture;

import com.fold8.reading.TestcontainersConfiguration;
import com.fold8.reading.toss.FakeTossUserClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.context.annotation.Import;
import org.springframework.util.unit.DataSize;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * D-I30: 바이트 상한을 설정으로 바꾸면 413 안내 문구가 따라간다 — 두 경로 모두.
 * <ul>
 * <li>서비스 경로: 서블릿 상한(2MB) 안이지만 {@code app.capture.max-image-bytes}(1MB)를 넘는 업로드 → {@link CaptureService}가 거른다</li>
 * <li>서블릿 경로: 서블릿 상한(2MB)도 넘는 업로드 → Tomcat 멀티파트 파서가 거르고 {@link CaptureUploadAdvice}가 답한다.
 * MockMvc는 멀티파트 파싱을 거치지 않아 이 경로를 못 보므로 실제 Tomcat을 띄운다</li>
 * </ul>
 * 두 상한을 다르게 둔 것은 테스트를 위해서다. 운영 설정은 둘을 같은 값으로 맞춘다(application.properties 주석).
 */
@Import({ TestcontainersConfiguration.class, CaptureTestConfiguration.class })
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT, properties = { "app.capture.ocr-client=scripted",
		"app.capture.max-image-bytes=1MB", "spring.servlet.multipart.max-file-size=2MB",
		"spring.servlet.multipart.max-request-size=3MB", "spring.servlet.multipart.file-size-threshold=3MB" })
class CaptureLimitMessageTests {

	@Value("${local.server.port}")
	int port;

	@Autowired
	JsonMapper json;

	@Autowired
	ScriptedOcrClient ocr;

	@Autowired
	CaptureProperties properties;

	private final HttpClient client = HttpClient.newHttpClient();

	private String signUp() throws Exception {
		String anonKey = "anon-" + UUID.randomUUID();
		HttpResponse<String> session = client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/session"))
				.header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString("{\"authCode\":\"" + FakeTossUserClient.authCodeFor(anonKey) + "\"}"))
				.build(), HttpResponse.BodyHandlers.ofString());
		assertThat(session.statusCode()).isEqualTo(201);
		return json.readTree(session.body()).get("token").asString();
	}

	private HttpResponse<String> upload(String token, byte[] image) throws Exception {
		String boundary = "----fold8" + UUID.randomUUID();
		return client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/captures"))
				.header("Authorization", "Bearer " + token)
				.header("Content-Type", "multipart/form-data; boundary=" + boundary)
				.POST(HttpRequest.BodyPublishers.ofByteArray(CaptureUploadDiskTests.multipartBody(boundary, "image", "page.png", image)))
				.build(), HttpResponse.BodyHandlers.ofString());
	}

	@Test
	void 설정을_1MB로_바꾸면_서비스_경로의_413_문구가_1MB를_말한다() throws Exception {
		assertThat(properties.maxImageBytes()).isEqualTo(DataSize.ofMegabytes(1));
		ocr.reset();
		String token = signUp();
		byte[] overAppLimit = new byte[(int) DataSize.ofMegabytes(1).toBytes() + 1];

		HttpResponse<String> response = upload(token, overAppLimit);

		assertThat(response.statusCode()).as(response.body()).isEqualTo(413);
		JsonNode body = json.readTree(response.body());
		assertThat(body.get("code").asString()).isEqualTo("IMAGE_TOO_LARGE");
		assertThat(body.get("message").asString()).isEqualTo("이미지는 1MB까지 올릴 수 있습니다.").doesNotContain("10MB");
		assertThat(ocr.received()).isEmpty();
	}

	@Test
	void 서블릿_멀티파트_상한을_넘어도_같은_코드와_같은_설정_기반_문구로_413() throws Exception {
		ocr.reset();
		String token = signUp();
		byte[] overServletLimit = new byte[(int) DataSize.ofMegabytes(2).toBytes() + 1];

		HttpResponse<String> response = upload(token, overServletLimit);

		assertThat(response.statusCode()).as(response.body()).isEqualTo(413);
		JsonNode body = json.readTree(response.body());
		assertThat(body.get("code").asString()).isEqualTo("IMAGE_TOO_LARGE");
		assertThat(body.get("message").asString()).isEqualTo(properties.imageTooLargeMessage())
				.isEqualTo("이미지는 1MB까지 올릴 수 있습니다.");
		assertThat(ocr.received()).isEmpty();
	}

}
