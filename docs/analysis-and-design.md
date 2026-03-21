# 📊 Microservices System — Analysis and Design

This document outlines the business logic analysis and service-oriented design for a specific business process (use case) in the microservices-based system.

**References:**
1. *Service-Oriented Architecture: Analysis and Design for Services and Microservices* — Thomas Erl (2nd Edition)
2. *Microservices Patterns: With Examples in Java* — Chris Richardson
3. *Bài tập — Phát triển phần mềm hướng dịch vụ* — Hung DN (2024)

---

## 1. 🎯 Problem Statement

Describe the specific business process (use case) your system addresses:

#### Post-Treatment Patient Monitoring & Medication Reminder System

- **Domain**: Healthcare 

- **Problem**: 

    After medical consultations, patients are typically responsible for managing their own medication schedules and follow-up appointments. This often leads to several issues:

    - Patients forget to take their medication on time.
    - Patients miss scheduled follow-up appointments.
    - Doctors cannot effectively monitor the patient’s condition remotely.
    - Patients must return to the hospital for simple progress checks, which increases inconvenience and hospital workload.

    Most existing electronic medical record (EMR) systems mainly focus on **storing medical data**, but they do not provide sufficient support for **post-treatment monitoring and follow-up care**.

- **Users/Actors**: 

  - Patients
  - Doctors
  - Hospital staff

- **Scope**: 

    ***In Scope:***
        - Sending automated medication reminders to patients based on schedules set by doctors
        - Notifying patients of upcoming follow-up appointments and check-ups
        - Allowing patients to confirm medication intake and report basic health symptoms
        - Enabling doctors to remotely monitor patient progress through a dashboard
        - Alerting doctors and hospital staff when patients miss medications or report abnormal symptoms
        - Managing post-treatment patient lists for doctors and hospital staff

    ***Out of Scope:***
        - Diagnosing diseases or providing in-depth medical advice
        - Full electronic medical record (EMR) management — this remains handled by existing EMR systems
        - Prescribing medications or modifying treatment plans
        - Processing medical billing or health insurance claims
        - Integrating with physical medical devices (e.g., blood pressure monitors, glucose meters)

---

## 2. 🧩 Service-Oriented Analysis

Analyze the business process to identify key functionalities and potential microservices.

### 2.1 Business Process Decomposition

| Step | Activity               | Actor    | Description                      |
|------|------------------------|----------|----------------------------------|
| 1    | Register / Login | Patient, Doctor, Hospital Staff | Users create accounts or log in to the system with role-based access |
| 2    | Set Medication Schedule | Doctor / Hospital Staff | Doctor or hospital staff inputs medication name, dosage, frequency, and reminder times for a patient |
| 3    | Set Follow-up Appointment | Doctor / Hospital Staff | Doctor or hospital staff schedules upcoming check-up dates and times for the patient |
| 4    | Receive Medication Reminder | Patient | Patient receives an automated notification to take medication at the scheduled time |
| 5    | Confirm Medication Intake | Patient | Patient confirms whether they took the medication or reports a missed dose |
| 6    | Report Health Symptoms | Patient | Patient submits a health status update including symptoms and severity |
| 7    | Monitor Patient Progress | Doctor / Hospital Staff | Doctor or hospital staff views medication adherence records and symptom reports via dashboard |
| 8    | Receive Alert | Doctor / Hospital Staff | System sends an alert when a patient misses a dose or reports abnormal symptoms |
| 9    | Send Appointment Reminder | System | Automated reminder sent to patient before a scheduled follow-up appointment |
| 10    | View & Confirm Appointment | Patient | Patient checks upcoming appointments and confirms or requests rescheduling |

### 2.2 Entity Identification

| Entity      | Attributes                     | Owned By      |
|-------------|--------------------------------|---------------|
| User | id, name, email, password, role (patient/doctor/staff) | Auth Service |
| Patient | id, userId, dateOfBirth, phoneNumber, assignedDoctorId | Patient Service |
| Doctor | id, userId, specialization, hospitalId | Doctor Service |
| Hospital Staff | id, userId, department, hospitalId | Doctor Service |
| Medication Schedule | id, patientId, createdBy, medicationName, dosage, frequency, startDate, endDate | Medication Service |
| Reminder | id, scheduleId, patientId, reminderTime, status (sent/confirmed/missed) | Notification Service |
| Symptom Report | id, patientId, reportDate, symptoms, severity | Monitoring Service |
| Appointment | id, patientId, createdBy, scheduledDate, location, status (upcoming/completed/missed) | Appointment Service |
| Alert | id, recipientId, patientId, alertType, message, createdAt | Alert Service |

### 2.3 Service Candidate Identification

Identify candidate services based on:
- **Business capability** decomposition
- **Domain-Driven Design** bounded contexts
- **Data ownership** boundaries

| Service | Responsibility |
|---------|----------------|
| **Auth Service** | Handle user registration, login, and role-based access control for patients, doctors, and hospital staff |
| **Patient Service** | Manage patient profiles, medical background, and doctor assignments |
| **Doctor Service** | Manage doctor and hospital staff profiles |
| **Medication Service** | Create and manage medication schedules set by doctors or hospital staff |
| **Notification Service** | Send automated medication reminders and appointment alerts to patients |
| **Monitoring Service** | Collect and store patient symptom reports, flag abnormal data for review |
| **Appointment Service** | Schedule, update, and track follow-up appointments created by doctors or hospital staff |
| **Alert Service** | Generate and deliver alerts to doctors and hospital staff based on patient behavior |

---

## 3. 🔄 Service-Oriented Design

### 3.1 Service Inventory

| Service     | Responsibility              | Type          |
|-------------|-----------------------------|---------------|
| Service A   | *(e.g., User management)*   | Entity / Task |
| Service B   | *(e.g., Order processing)*  | Entity / Task |
| Gateway     | API routing & aggregation   | Utility       |

### 3.2 Service Capabilities (Interface Design)

**Service A:**
| Capability          | Method | Endpoint        | Input              | Output            |
|---------------------|--------|-----------------|--------------------|--------------------|
| List items          | GET    | `/items`        | query params       | Item[]             |
| Create item         | POST   | `/items`        | ItemCreate body    | Item               |

**Service B:**
| Capability          | Method | Endpoint        | Input              | Output            |
|---------------------|--------|-----------------|--------------------|--------------------|
| ...                 | ...    | ...             | ...                | ...                |

### 3.3 Service Interactions

Describe the collaboration patterns:

```mermaid
sequenceDiagram
    participant U as User
    participant GW as Gateway
    participant SA as Service A
    participant SB as Service B
    participant DB as Database

    U->>GW: POST /api/action
    GW->>SA: Forward request
    SA->>DB: Query/Update
    SA->>SB: Inter-service call (if needed)
    SB-->>SA: Response
    SA-->>GW: Result
    GW-->>U: Response
```

### 3.4 Data Ownership & Boundaries

| Data Entity | Owner Service | Access Pattern          |
|-------------|---------------|-------------------------|
| ...         | Service A     | CRUD via REST API       |
| ...         | Service B     | Read via events/API     |

---

## 4. 📋 API Specifications

Complete API definitions are in:
- [`docs/api-specs/service-a.yaml`](api-specs/service-a.yaml)
- [`docs/api-specs/service-b.yaml`](api-specs/service-b.yaml)

---

## 5. 🗄️ Data Model

Describe the data model for each service:

### Service A — Data Model

```
┌─────────────────┐
│     Entity       │
├─────────────────┤
│ id: UUID         │
│ name: string     │
│ created_at: date │
└─────────────────┘
```

### Service B — Data Model

*(Add your data model here)*

---

## 6. ❗ Non-Functional Requirements

| Requirement    | Description                                         |
|----------------|-----------------------------------------------------|
| Performance    | *(e.g., < 200ms response time)*                    |
| Scalability    | *(e.g., handle 1000 concurrent users)*             |
| Availability   | *(e.g., 99.9% uptime)*                              |
| Security       | *(e.g., JWT auth, HTTPS, input validation)*        |

```