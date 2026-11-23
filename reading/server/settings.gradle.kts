plugins {
	// JDK 25가 없으면 Gradle이 프로젝트 전용으로 자동으로 받는다 (시스템에 설치하지 않는다).
	id("org.gradle.toolchains.foojay-resolver-convention") version "1.0.0"
}

rootProject.name = "reading-server"
