package com.fold8.reading.toss;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.SecureRandom;
import java.security.cert.Certificate;
import java.util.Base64;
import java.util.HexFormat;
import java.util.concurrent.TimeUnit;

/**
 * 테스트 전용 mTLS 인증서. 실제 토스 인증서는 저장소에 넣을 수 없으므로(reading/tech/toss-connect.md 2.1절), 테스트가 돌 때마다
 * JDK의 {@code keytool}로 자가 서명 인증서를 새로 만들어 임시 폴더에 PEM 두 장({@code *_public.crt}, {@code *_private.key})으로 쓴다.
 * 콘솔이 주는 파일과 같은 모양이라 운영과 같은 {@code spring.ssl.bundle.pem.<이름>.keystore.*} 경로를 그대로 탄다.
 * <p>
 * keytool을 고른 이유: JDK에 늘 들어 있어 의존성이 없다. 버린 안: BouncyCastle(테스트 하나를 위해 의존성이 크다),
 * {@code sun.security.x509}(내부 API, {@code --add-exports} 필요). keytool은 개인 키를 PEM으로 내보내지 못하므로 PKCS12로 받아
 * Java에서 PKCS#8 PEM으로 직접 쓴다.
 *
 * @param directory PEM 파일이 들어 있는 임시 폴더. 테스트가 끝나면 {@link #delete()}로 지운다
 * @param certificate 인증서 PEM 경로
 * @param privateKey 개인 키 PEM(PKCS#8) 경로
 */
record TestMtlsCertificate(Path directory, Path certificate, Path privateKey) {

	private static final String ALIAS = "reading-test";

	static TestMtlsCertificate generate() {
		try {
			Path dir = Files.createTempDirectory("reading-test-mtls-");
			Path keystore = dir.resolve("keystore.p12");
			// 테스트마다 새로 만드는 임시 저장소의 비밀번호. 비밀값이 아니며 코드에 고정하지 않는다.
			String password = randomPassword();
			runKeytool(keystore, password);

			KeyStore store = KeyStore.getInstance("PKCS12");
			try (var in = Files.newInputStream(keystore)) {
				store.load(in, password.toCharArray());
			}
			PrivateKey key = (PrivateKey) store.getKey(ALIAS, password.toCharArray());
			Certificate cert = store.getCertificate(ALIAS);
			Files.delete(keystore);

			Path certificatePem = dir.resolve(ALIAS + "_public.crt");
			Path privateKeyPem = dir.resolve(ALIAS + "_private.key");
			Files.writeString(certificatePem, pem("CERTIFICATE", cert.getEncoded()), StandardCharsets.US_ASCII);
			Files.writeString(privateKeyPem, pem("PRIVATE KEY", key.getEncoded()), StandardCharsets.US_ASCII);
			return new TestMtlsCertificate(dir, certificatePem, privateKeyPem);
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
		catch (GeneralSecurityException | InterruptedException ex) {
			throw new IllegalStateException("테스트용 인증서 생성 실패", ex);
		}
	}

	/** Spring 리소스 표기({@code file:...})의 인증서 경로 */
	String certificateLocation() {
		return "file:" + certificate.toAbsolutePath();
	}

	/** Spring 리소스 표기({@code file:...})의 개인 키 경로 */
	String privateKeyLocation() {
		return "file:" + privateKey.toAbsolutePath();
	}

	void delete() {
		try {
			Files.deleteIfExists(certificate);
			Files.deleteIfExists(privateKey);
			Files.deleteIfExists(directory);
		}
		catch (IOException ex) {
			throw new UncheckedIOException(ex);
		}
	}

	private static void runKeytool(Path keystore, String password) throws IOException, InterruptedException {
		Path keytool = Path.of(System.getProperty("java.home"), "bin", "keytool");
		if (!Files.isExecutable(keytool)) {
			throw new IllegalStateException("keytool을 찾지 못했습니다: " + keytool);
		}
		Process process = new ProcessBuilder(keytool.toString(), "-genkeypair", "-alias", ALIAS, "-keyalg", "EC",
				"-groupname", "secp256r1", "-sigalg", "SHA256withECDSA", "-dname", "CN=" + ALIAS, "-validity", "1",
				"-storetype", "PKCS12", "-keystore", keystore.toString(), "-storepass", password, "-keypass", password)
				.redirectErrorStream(true)
				.start();
		String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
		if (!process.waitFor(60, TimeUnit.SECONDS)) {
			process.destroyForcibly();
			throw new IllegalStateException("keytool이 60초 안에 끝나지 않았습니다");
		}
		if (process.exitValue() != 0) {
			throw new IllegalStateException("keytool 실패 (exit " + process.exitValue() + "): " + output);
		}
	}

	private static String randomPassword() {
		byte[] bytes = new byte[16];
		new SecureRandom().nextBytes(bytes);
		return HexFormat.of().formatHex(bytes);
	}

	private static String pem(String type, byte[] der) {
		String body = Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.US_ASCII)).encodeToString(der);
		return "-----BEGIN " + type + "-----\n" + body + "\n-----END " + type + "-----\n";
	}

}
