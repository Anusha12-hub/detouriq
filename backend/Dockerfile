FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml build-maven.sh google-central.xml ./
# Keep resolved artifacts in an ordinary builder layer so source-only edits
# can reuse them even on builders which discard mutable cache mounts.
RUN bash build-maven.sh test-compile
COPY src src
RUN bash build-maven.sh verify
FROM eclipse-temurin:21-jre
RUN groupadd --gid 10001 detouriq && useradd --uid 10001 --gid 10001 --create-home --shell /usr/sbin/nologin detouriq
WORKDIR /opt/detouriq
COPY --from=build --chmod=0444 /src/target/detouriq.jar /app.jar
COPY --chmod=0555 start.sh /opt/detouriq/start.sh
USER detouriq:detouriq
RUN test -s /app.jar && test -r /app.jar && test -x /opt/java/openjdk/bin/java && /bin/sh -n /opt/detouriq/start.sh
# Do not inherit the base image's certificate-management entrypoint.
ENTRYPOINT []
CMD ["/bin/sh","/opt/detouriq/start.sh"]
