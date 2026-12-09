# Stage 1: Build Spring Boot JAR with Maven + Java 21
FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /build

COPY demo/.mvn .mvn
COPY demo/mvnw demo/pom.xml ./
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B

COPY demo/src ./src
RUN ./mvnw clean package -DskipTests -B

# Stage 2: Minimal Java 21 JRE runtime
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder /build/target/*.jar app.jar
RUN chown appuser:appgroup app.jar

USER appuser
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD wget -qO- http://localhost:8080/api/health || exit 1

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
