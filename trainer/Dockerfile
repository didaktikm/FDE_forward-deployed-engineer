# Тренажёр Claude Code: отдельный образ, не связанный с образом сайта.
FROM python:3.13-alpine@sha256:758d04216452bb905dc25d2c34792b88c111eb4306b754a4cabb655293fca8a5
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    DB_PATH=/data/trainer.db CONTENT_DIR=/app/content/ru BASE_PATH=/trainer PORT=8080
WORKDIR /app
# Только стандартная библиотека: pip и сторонние пакеты не нужны.
RUN mkdir -p /data && chown 10001:10001 /data
COPY app/ app/
COPY content/ru/content.json content/ru/content.json
# Проверка контента при сборке: битый YAML не попадёт в образ.
RUN DB_PATH=/tmp/build-check.db python -c "import sys; sys.path.insert(0, 'app'); import server; print(server.init_db(), 'questions')" \
 && rm -f /tmp/build-check.db
USER 10001:10001
VOLUME ["/data"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request,os;urllib.request.urlopen('http://127.0.0.1:'+os.environ['PORT']+'/healthz',timeout=2)"
CMD ["python", "app/server.py"]
