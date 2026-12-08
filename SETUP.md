# Quick Setup Guide

## Prerequisites
- Java 17 JDK
- Node.js 18+
- MongoDB (Atlas or Local)

## Environment Setup

### 1. Backend (.env file)
Create/update `backend/.env`:
```env
MONGODB_URI=mongodb://localhost:27017/stillroom_dev
JWT_SECRET=<generate-a-new-strong-random-secret>
CORS_ORIGINS=http://localhost:5173
PORT=8080
SEED_DEMO_DATA=false
# Optional: provision an initial admin account locally
# ADMIN_EMAIL=admin@stillroom.local
# ADMIN_PASSWORD=<choose-a-strong-password-at-least-8-chars>
```

### 2. Frontend (.env file)
Optional in local development (Vite proxies `/api` to `http://localhost:8080`). Create `frontend/.env` to override:
```env
VITE_API_URL=http://localhost:8080/api
```

## Running the Project

### Terminal 1 - Backend
```bash
cd backend
.\mvnw.cmd spring-boot:run
```
✅ Backend starts at `http://localhost:8080`

### Terminal 2 - Frontend
```bash
cd frontend
npm install
npm run dev
```
✅ Frontend starts at `http://localhost:5173`

## Access the App
- **User App**: http://localhost:5173
- **API Server**: http://localhost:8080/api

Done! 🎉
