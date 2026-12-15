# Patient Admission Management App

**Live link:** https://patient-app-0488.onrender.com/

## Tech stack
React 18 (Vite), Python Flask, SQLAlchemy, PostgreSQL (SQLite for local runs), Docker on Render.

## Features
Add, list, edit, delete (with confirmation) and discharge patients; filter by ward, department and doctor; search by name; responsive layout; validation in both frontend and backend.

## Run locally
```
cd backend && pip install -r requirements.txt && python app.py
cd frontend && npm install && npm run dev     # second terminal, open http://localhost:5173
```

## API
`GET /api/options`, `GET|POST /api/patients`, `PUT|DELETE /api/patients/<id>`, `PATCH /api/patients/<id>/discharge`

## Deploy
1. Create a free PostgreSQL database on Neon and copy its connection string.
2. On Render, create a Web Service from this repo (runtime: Docker, free plan).
3. Add the environment variable `DATABASE_URL` with that string.

The free Render instance sleeps when idle, so the first load can take about a minute.

## Screenshots
![Desktop](screenshots/desktop.png)
![Mobile](screenshots/mobile.png)
