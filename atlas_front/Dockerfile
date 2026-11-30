# Versiones fijas: se actualizan a mano

# Etapa 1: build de Angular (esta etapa no viaja a la imagen final)
FROM node:24.21.0-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
# --ignore-scripts: ningún paquete de npm ejecuta código al instalarse
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build

# Etapa 2: servir los ficheros estáticos con nginx sin root (escucha en el 8080, sin Node ni npm).
# nginx también hace de proxy de /api al backend: front y back en el mismo origen, sin CORS
FROM nginxinc/nginx-unprivileged:1.30.6-alpine-slim
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/atlas_front/browser /usr/share/nginx/html

EXPOSE 8080
