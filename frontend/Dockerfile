FROM node:20-alpine AS build

ARG VITE_API_BASE_URL=http://localhost:8000
ARG VITE_VISIBLE_ROLES=student

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend ./

ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_VISIBLE_ROLES=${VITE_VISIBLE_ROLES}

RUN npm run build

FROM nginx:1.27-alpine

COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]