# ==============================================================================
# GLAZ.ID Backend — Multi-stage Dockerfile (Java 21 + Spring Boot 4.0.0)
# Designed for Render Free / Koyeb Free (512 MB RAM container)
# Set Root Directory = backend when deploying on Render/Koyeb
# ==============================================================================

# --- Stage 1: Build JAR ---
FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /app

# Cache Maven dependencies first
COPY pom.xml .
RUN mvn -B dependency:go-offline

# Copy source and package executable JAR
COPY src ./src
RUN mvn -B clean package -DskipTests

# --- Stage 2: Minimal JRE Runtime ---
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# Run as non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=build /app/target/*.jar app.jar
RUN chown appuser:appgroup app.jar

USER appuser

EXPOSE 8080

# Tuned for 512 MB RAM free-tier containers (Render Free / Koyeb Free)
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=65.0 -XX:+UseSerialGC"

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -Djava.security.egd=file:/dev/./urandom -jar app.jar"]
