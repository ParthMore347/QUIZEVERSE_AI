FROM python:3.11-slim

WORKDIR /app

# Copy the requirements list first to utilize layer caching
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the full-stack application files into the container
COPY . .

# Set PYTHONPATH so python can locate backend modules (database.py, auth.py, rate_limiter.py)
ENV PYTHONPATH=/app/backend

# Expose default port 8080 (Render dynamically injects $PORT at runtime)
EXPOSE 8080

# Honor Render's $PORT env variable when present, falling back to 8080 locally
CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8080}"]
