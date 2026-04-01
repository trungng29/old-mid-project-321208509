# Staff Service

Manages MedicalStaff, Doctor, and HospitalStaff profiles.

## Ports
- **REST**: 5003
- **gRPC**: 50003

## REST Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| GET | `/staff` | Get all staff (with optional filters) |
| GET | `/staff/:id` | Get staff member by MedicalStaff ID |
| POST | `/staff/doctors` | Create a Doctor profile |
| POST | `/staff/hospital-staff` | Create a HospitalStaff profile |

## gRPC

- `rpc GetStaff(GetStaffRequest) returns (MedicalStaffResponse)` — used internally by Notification Service

## Query Parameters (GET /staff)

| Param | Type | Description |
|-------|------|-------------|
| userId | UUID | Filter by user ID |
| hospitalId | UUID | Filter by hospital ID |
| staffType | string | Filter by type: `DOCTOR` or `HOSPITAL_STAFF` |
| page | number | Page number (default: 1) |
| limit | number | Items per page (default: 20) |

## Data Model

- **MedicalStaff** — base entity with `userId` and `hospitalId`
- **Doctor** — extends MedicalStaff with `specialization`
- **HospitalStaff** — extends MedicalStaff with `department`

Creating a Doctor or HospitalStaff automatically creates the parent MedicalStaff record in a single transaction.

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
docker build -t staff-service .
docker run -p 5003:5003 -p 50003:50003 staff-service
```
