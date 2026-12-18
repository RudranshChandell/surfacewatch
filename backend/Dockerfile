# ---- Build Stage ----
FROM eclipse-temurin:17-jdk-alpine AS build
WORKDIR /app

# Copy Maven wrapper and pom first for better layer caching
COPY mvnw ./
COPY .mvn .mvn
COPY pom.xml ./

# Ensure Unix line endings on Windows checkouts and executable bit
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw

# Copy source and package executable Spring Boot JAR
COPY src ./src
RUN ./mvnw package -DskipTests -B

# ---- Runtime Stage ----
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

RUN addgroup -S surfacewatch && adduser -S surfacewatch -G surfacewatch

COPY --from=build /app/target/*.jar /app/app.jar
RUN chown surfacewatch:surfacewatch /app/app.jar

USER surfacewatch

ENV PORT=8080
EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec java -Dserver.port=${PORT:-8080} -jar /app/app.jar"]
