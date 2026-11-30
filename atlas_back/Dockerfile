# Versiones fijas: se actualizan a mano

# Etapa 1: compilar el jar con Maven (esta etapa no viaja a la imagen final)
FROM maven:3.9.16-eclipse-temurin-17 AS build
WORKDIR /app

# Copiamos primero el pom.xml para aprovechar la cache de Docker:
# si no cambian las dependencias, no se vuelven a descargar en cada build
COPY pom.xml .
RUN mvn -B dependency:go-offline

COPY src ./src
RUN mvn -B clean package -DskipTests

# Etapa 2: imagen final, solo el JRE + el jar + pg_dump para los backups.
# Alpine con el OpenJDK de Alpine: a diferencia de eclipse-temurin:*-jre-alpine, existe para
# arm64 (Mac con Apple Silicon) además de amd64
FROM alpine:3.22

# pg_dump tiene que ser de la misma versión mayor que el servidor de Postgres (o más nueva).
# Si actualizas Postgres en el Mac, cambia este argumento (p. ej. postgresql18-client)
ARG PG_CLIENT=postgresql17-client
RUN apk add --no-cache openjdk17-jre-headless tzdata ${PG_CLIENT}
ENV TZ=Europe/Madrid

WORKDIR /app

# Usuario no root: si alguien compromete el proceso Java, no tiene privilegios de root dentro del contenedor
RUN addgroup -S -g 10001 spring && adduser -S -u 10001 -G spring spring
# El jar es de root y solo lectura para el proceso: no puede modificarse a sí mismo
COPY --from=build /app/target/atlas_back-*.jar app.jar
USER spring

ENV SPRING_PROFILES_ACTIVE=docker
EXPOSE 8084
# Memoria acotada al límite del contenedor; /tmp es un tmpfs (el sistema de ficheros es de solo lectura)
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-Djava.io.tmpdir=/tmp", "-jar", "/app/app.jar"]
