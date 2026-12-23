FROM python:3.12-slim
WORKDIR /app
COPY apps/api/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt
COPY apps/api/app /app/app
COPY data/processed/foods.parquet /app/data/processed/foods.parquet
ENV FOODS_PARQUET=/app/data/processed/foods.parquet
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
