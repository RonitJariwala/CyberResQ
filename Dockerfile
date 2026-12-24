# docker build -t recovery-assistant .
# docker run --rm -p 127.0.0.1:8000:8000 recovery-assistant
# Incidents are lost when the container stops. There is no login, so keep the 127.0.0.1 part.
FROM python:3.12-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
ENV RECOVERY_DB=/tmp/recovery.db
USER nobody
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
