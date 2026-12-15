# Node only builds the React files; the running server is Python
FROM node:20-slim AS ui
WORKDIR /ui
COPY frontend/ .
RUN npm install && npm run build

FROM python:3.12-slim
WORKDIR /app/backend
COPY backend/ .
RUN pip install --no-cache-dir -r requirements.txt
COPY --from=ui /ui/dist ../frontend/dist
CMD gunicorn app:app --bind 0.0.0.0:${PORT:-5000}
