# Stage 1: Build
FROM maven:3.9.2-eclipse-temurin-17 AS builder
WORKDIR /app/backend
COPY backend/pom.xml .
COPY backend/src ./src
COPY backend/.mvn ./.mvn
RUN mvn -B package -DskipTests

# Stage 2: Runtime
FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
COPY --from=builder /app/backend/target/ecommerce-backend-1.0.0.jar app.jar
ENV PORT=8080
ENV JAVA_OPTS="-Xms256m -Xmx512m"
EXPOSE 8080
CMD ["sh", "-c", "java $JAVA_OPTS -Dserver.port=${PORT:-8080} -jar /app/app.jar"]
