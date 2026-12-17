FROM node:22-alpine

# 타임존은 .env 의 TZ 가 유일한 소스 (compose build.args 로 주입).
# tzdata 는 설정값이 아니라 의존성 — 없으면 셸 date·cron 이 TZ 를 무시하고 UTC.
RUN apk add --no-cache tzdata
ARG TZ
ENV TZ=${TZ}

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY prisma ./prisma/
RUN npx prisma generate

COPY . .

EXPOSE 3000

# Boot sequence:
# 1. prisma migrate deploy  — apply pending migrations
# 2. prisma generate        — recover client after volume mount override
# 3. next dev --turbopack   — hot reload dev server
CMD ["sh", "-c", "\
  npx prisma migrate deploy || echo '[boot] migrate deploy skipped — OK if empty DB' \
  && npx prisma generate \
  && exec npx next dev --turbopack \
"]
