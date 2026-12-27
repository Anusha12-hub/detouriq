FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
COPY src src
RUN --mount=type=cache,target=/root/.m2/repository mvn -B -ntp package
FROM eclipse-temurin:21-jre
COPY --from=build /src/target/detouriq.jar /app.jar
USER 10001
ENTRYPOINT ["java","-jar","/app.jar"]
