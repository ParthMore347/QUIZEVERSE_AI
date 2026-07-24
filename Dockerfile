FROM python:3.11-slim

WORKDIR /app

# Copy the requirements list first to utilize layer caching
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the rest of the full-stack application files into the container
COPY . .

# Set PYTHONPATH so python can locate backend modules (database.py, auth.py, rate_limiter.py)
ENV PYTHONPATH=/app/backend

# Expose port 8080 for AWS/Render visibility
EXPOSE 8080

# Run the uvicorn server engine using production module paths
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8080"]
