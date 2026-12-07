FROM node:20-alpine AS build

WORKDIR /app
COPY package.json package-lock.json ./
# Cypress solo se usa para pruebas E2E locales: no se descarga su binario en la imagen
ENV CYPRESS_INSTALL_BINARY=0
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build:mobile

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/activate/browser /usr/share/nginx/html

EXPOSE 80
