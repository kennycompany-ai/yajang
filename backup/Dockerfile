FROM alpine:3.20

RUN apk add --no-cache bash tzdata postgresql-client rclone age

# 타임존은 .env 의 TZ 가 유일한 소스. 백업 파일명·cron 스케줄이 이 값에 걸린다.
ARG TZ
ENV TZ=${TZ}

COPY backup/entrypoint.sh backup/backup-db.sh /scripts/
RUN chmod +x /scripts/*.sh

CMD ["/scripts/entrypoint.sh"]
