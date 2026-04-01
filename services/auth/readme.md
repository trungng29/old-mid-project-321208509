# Auth Service

**Port:** 5001

## Overview

Handles user registration, login, logout, and token verification. Generates JWT tokens for authentication across all services.

## Features

- ✅ User registration with password hashing (bcryptjs)
- ✅ Login with email and password
- ✅ JWT token generation (24h expiry by default)
- ✅ Token verification
- ✅ PostgreSQL persistence
- ✅ Auto table creation on startup

## API Endpoints

### POST /auth/register
Create new user account

**Input:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "PATIENT"  // PATIENT | DOCTOR | STAFF
}
```

**Output (201):**
```json
{
  "user": {
    "id": "uuid",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "PATIENT",
    "created_at": "2026-04-01T..."
  },
  "token": "eyJhbGc..."
}
```

### POST /auth/login
Login and get JWT token

**Input:**
```json
{
  "username": "john@example.com",  // email used as username
  "password": "password123"
}
```

**Output (200):**
```json
{
  "token": "eyJhbGc...",
  "user": {
    "id": "uuid",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "PATIENT"
  }
}
```

### POST /auth/logout
Logout (client-side token discard)

**Output (200):**
```json
{
  "message": "Logged out successfully"
}
```

### GET /auth/verify (optional)
Verify JWT token validity

**Header:**
```
Authorization: Bearer <JWT_TOKEN>
```

**Output (200):**
```json
{
  "valid": true,
  "claims": {
    "userId": "uuid",
    "role": "PATIENT",
    "iat": 1234567890,
    "exp": 1234654290
  }
}
```

## Environment Variables

```env
PORT=5001
JWT_SECRET=your-secret-key
JWT_EXPIRY=24h
DB_USER=postgres
DB_PASSWORD=postgres
DB_HOST=auth-db
DB_PORT=5432
DB_NAME=auth_service
CORS_ORIGIN=*
```

## Database

Creates `users` table with columns:
- id (UUID, PK)
- name (VARCHAR)
- email (VARCHAR, unique)
- password_hash (VARCHAR)
- role (PATIENT | DOCTOR | STAFF)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
- status (ACTIVE | INACTIVE)

## Running

```bash
npm install
npm start
```

## Testing

```bash
# Register
curl -X POST http://localhost:5001/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"John","email":"john@example.com","password":"123456","role":"PATIENT"}'

# Login
curl -X POST http://localhost:5001/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"john@example.com","password":"123456"}'

# Verify token
curl http://localhost:5001/auth/verify \
  -H "Authorization: Bearer <TOKEN>"
```

## Notes

- JWT claims must contain `userId` and `role` for API Gateway RBAC
- Passwords are hashed with bcryptjs (10 rounds)
- Email is unique per user
- Token expiry: 24 hours by default
