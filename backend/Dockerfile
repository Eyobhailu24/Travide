FROM python:3.12-slim

WORKDIR /app
ENV APP_ENV=production PYTHONUNBUFFERED=1
COPY pyproject.toml requirements.lock alembic.ini ./
COPY app ./app
COPY migrations ./migrations
RUN pip install --no-cache-dir -r requirements.lock . \
    && useradd --system --no-create-home travide
USER travide
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
