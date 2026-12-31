# Build stage
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY pom.xml .
RUN mvn -B dependency:go-offline || true
COPY src ./src
RUN mvn -B -DskipTests package

# Runtime stage
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 10001 --create-home varuna
COPY --from=build /workspace/target/varuna-os-api-0.1.0.jar /app/app.jar
RUN mkdir -p /varuna-private-documents && chown -R varuna:varuna /varuna-private-documents /app
USER varuna
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=75.0","-jar","/app/app.jar"]
