# Patient Service

Manages patient profiles including health metrics (height, weight, blood type).

## Ports
- **REST**: 5002
- **gRPC**: 50002

## REST Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| GET | `/patients` | Get all patients (with optional filters) |
| GET | `/patients/:id` | Get patient by ID |
| POST | `/patients` | Create patient profile |
| PUT | `/patients/:id` | Update patient profile |

## gRPC

- `rpc GetPatient(GetPatientRequest) returns (PatientResponse)` — used internally by Medication, Monitoring, and Notification services

## Query Parameters (GET /patients)

| Param | Type | Description |
|-------|------|-------------|
| userId | UUID | Filter by user ID |
| bloodType | string | Filter by blood type (A+, A-, B+, B-, AB+, AB-, O+, O-) |
| page | number | Page number (default: 1) |
| limit | number | Items per page (default: 20) |

## Environment Variables

See `.env.example` for all required variables.

## Run Locally

```bash
cp .env.example .env
npm install
npm start
```

## Docker

```bash
docker build -t patient-service .
docker run -p 5002:5002 -p 50002:50002 patient-service
```
