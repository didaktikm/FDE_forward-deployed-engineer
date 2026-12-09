# Новостной AI-дайджест: сбор, LLM и Telegram-бот в одном процессе (args: ["worker"]).
FROM python:3.13-alpine@sha256:758d04216452bb905dc25d2c34792b88c111eb4306b754a4cabb655293fca8a5
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 SOURCES_FILE=/app/sources.yaml
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY news_digest/ news_digest/
COPY tests/ tests/
COPY sources.yaml .
# Тесты при сборке: сломанная логика не попадёт в образ.
RUN python -m unittest discover -s tests && rm -rf tests
USER 10001:10001
ENTRYPOINT ["python", "-m", "news_digest"]
CMD ["worker"]
