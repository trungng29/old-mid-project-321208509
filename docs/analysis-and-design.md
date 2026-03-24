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
| 1 | Register / Login | Patient, Doctor, HospitalStaff | Users create accounts or log in to the system with role-based access |
| 2 | Create patient account | Doctor / HospitalStaff | After treatment, medical staff creates an account for the patient on the system |
| 3 | Create appointment | Doctor / HospitalStaff | Schedule a medical visit for the patient (initial or follow-up) |
| 4 | Create appointment report | Doctor | Record examination findings, diagnosis, and treatment after each visit |
| 5 | Issue prescription | Doctor | Create a prescription with one or more medications and medical supplies linked to the appointment report |
| 6 | Add prescription items | Doctor | Add each medication or medical supply item with dosage, frequency, and instructions |
| 7 | Generate medication schedule | System | Automatically generate scheduled reminders for each prescription item |
| 8 | Receive reminder notification | Patient | Patient receives an automated notification at each scheduled medication or dressing change time |
| 9 | Submit report | Patient | Patient confirms completion by uploading photo/video evidence — either a MedicationIntakeLog or SymptomReport |
| 10 | Monitor patient progress | Doctor / HospitalStaff | Review submitted reports, evidence, and schedule completion status |
| 11 | Send follow-up request | Doctor / HospitalStaff / System | Send a re-examination request to the patient when recovery is poor or patient is non-compliant |
| 12 | Request follow-up (patient) | Patient | Patient self-requests a re-examination when feeling unwell or concerned |
| 13 | Acknowledge follow-up request | Patient | Patient receives and acknowledges the follow-up request with reason and instructions |

### 2.2 Entity Identification

| Entity      | Attributes                     | Owned By      |
|-------------|--------------------------------|---------------|
| User | id, name, email, password, role (PATIENT/DOCTOR/STAFF) | Auth Service |
| Patient | id, userId, dateOfBirth, phoneNumber, assignedMedicalStaffId | Patient Service |
| MedicalStaff | id, userId, hospitalId | Staff Service |
| Doctor | id, medicalStaffId, specialization | Staff Service |
| HospitalStaff | id, medicalStaffId, department | Staff Service |
| Appointment | id, patientId, createdBy, scheduledDate, status | Appointment Service |
| AppointmentReport | id, appointmentId, findings, treatment, createdBy, createdAt | Appointment Service |
| FollowUpRequest | id, appointmentId, requestedBy, requestType (PATIENT_INITIATED/DOCTOR_INITIATED/SYSTEM_GENERATED), reason, sentAt, status | Appointment Service |
| Prescription | id, appointmentReportId, diagnosisName, diagnosisCode, notes, status | Medication Service |
| PrescriptionItem | id, prescriptionId, medicationId, dosage, frequency, startDate, endDate, instructions | Medication Service |
| Medication | id, name, type (DRUG/MEDICAL_SUPPLY), unit, dosageForm, description | Medication Service |
| MedicationSchedule | id, prescriptionItemId, scheduledTime, status (PENDING/CONFIRMED/MISSED) | Medication Service |
| Report | id, medicationScheduleId, submittedAt, evidenceUrl, status (PENDING/SUBMITTED/REJECTED) | Monitoring Service |
| MedicationIntakeLog | id, reportId, medicationName, dosageTaken | Monitoring Service |
| SymptomReport | id, reportId, symptoms, severity, woundPhotoUrl | Monitoring Service |

### 2.3 Service Candidate Identification

Identify candidate services based on:
- **Business capability** decomposition
- **Domain-Driven Design** bounded contexts
- **Data ownership** boundaries

| Service | Responsibility |
|---------|----------------|
| **Auth Service** | Handle registration, login, and role-based access control for all user types |
| **Patient Service** | Manage patient profiles and medical staff assignments |
| **Staff Service** | Manage MedicalStaff, Doctor, and HospitalStaff profiles and permissions |
| **Appointment Service** | Manage appointments, appointment reports, and follow-up requests |
| **Medication Service** | Manage medication catalog, prescriptions, prescription items, and medication schedules |
| **Monitoring Service** | Collect and store submitted reports including medication intake logs and symptom reports |
| **Notification Service** | Deliver medication reminders and follow-up request notifications to patients |

---

## 3. 🔄 Service-Oriented Design

### 3.1 Service Inventory

| Service     | Responsibility              | Type          |
|-------------|-----------------------------|---------------|
| Auth Service | Handle registration, login, and role-based access control | Utility |
| Patient Service | Manage patient profiles and assignments | Entity |
| Staff Service | Manage doctor and hospital staff profiles | Entity |
| Appointment Service | Manage appointments, reports, and follow-up requests | Entity |
| Medication Service | Manage medications, prescriptions, and schedules | Entity |
| Monitoring Service | Collect and store patient-submitted reports | Task |
| Notification Service | Deliver reminders and notifications to patients | Task |
| API Gateway | Handle API routing and request aggregation across all services | Utility |

### 3.2 Service Capabilities (Interface Design)

**Auth Service:**

| Capability | Method | Endpoint | Input | Output |
|------------|--------|----------|-------|--------|
| Register user | POST | `/auth/register` | name, email, password, role | User |
| Login | POST | `/auth/login` | email, password | JWT token |
| Logout | POST | `/auth/logout` | JWT token | Success message |
| Verify token | GET | `/auth/verify` | JWT token | User role & id |

**Patient Service:**

| Capability | Method | Endpoint | Input | Output |
|------------|--------|----------|-------|--------|
| Get all patients | GET | `/patients` | query params | Patient[] |
| Get patient by ID | GET | `/patients/{id}` | patientId | Patient |
| Create patient profile | POST | `/patients` | Patient body | Patient |
| Update patient profile | PUT | `/patients/{id}` | Patient body | Patient |

**Staff Service:**

| Capability | Method | Endpoint | Input | Output |
|------------|--------|----------|-------|--------|
| Get all staff | GET | `/staff` | query params | MedicalStaff[] |
| Get staff by ID | GET | `/staff/{id}` | staffId | MedicalStaff |
| Create doctor profile | POST | `/staff/doctors` | Doctor body | Doctor |
| Create hospital staff profile | POST | `/staff/hospital-staff` | HospitalStaff body | HospitalStaff |

**Appointment Service:**

| Capability | Method | Endpoint | Input | Output |
|------------|--------|----------|-------|--------|
| Get all appointments | GET | `/appointments` | patientId / doctorId | Appointment[] |
| Get appointment by ID | GET | `/appointments/{id}` | appointmentId | Appointment |
| Create appointment | POST | `/appointments` | Appointment body | Appointment |
| Update appointment | PUT | `/appointments/{id}` | Appointment body | Appointment |
| Create appointment report | POST | `/appointments/{id}/report` | AppointmentReport body | AppointmentReport |
| Get appointment report | GET | `/appointments/{id}/report` | appointmentId | AppointmentReport |
| Create follow-up request | POST | `/appointments/{id}/follow-up` | FollowUpRequest body | FollowUpRequest |
| Get follow-up requests | GET | `/appointments/{id}/follow-up` | appointmentId | FollowUpRequest[] |

**Medication Service:**

| Capability | Method | Endpoint | Input | Output |
|------------|--------|----------|-------|--------|
| Get all medications | GET | `/medications` | query params | Medication[] |
| Create medication | POST | `/medications` | Medication body | Medication |
| Create prescription | POST | `/prescriptions` | Prescription body | Prescription |
| Get prescription by ID | GET | `/prescriptions/{id}` | prescriptionId | Prescription |
| Add prescription item | POST | `/prescriptions/{id}/items` | PrescriptionItem body | PrescriptionItem |
| Get prescription items | GET | `/prescriptions/{id}/items` | prescriptionId | PrescriptionItem[] |
| Get medication schedules | GET | `/schedules` | prescriptionItemId | MedicationSchedule[] |
| Update schedule status | PUT | `/schedules/{id}` | status | MedicationSchedule |

**Monitoring Service:**

| Capability | Method | Endpoint | Input | Output |
|------------|--------|----------|-------|--------|
| Submit report | POST | `/reports` | Report body | Report |
| Get reports by schedule | GET | `/reports` | medicationScheduleId | Report[] |
| Submit intake log | POST | `/reports/{id}/intake-log` | MedicationIntakeLog body | MedicationIntakeLog |
| Submit symptom report | POST | `/reports/{id}/symptom` | SymptomReport body | SymptomReport |
| Get report by ID | GET | `/reports/{id}` | reportId | Report |

**Notification Service:**

| Capability | Method | Endpoint | Input | Output |
|------------|--------|----------|-------|--------|
| Send medication reminder | POST | `/notifications/reminder` | patientId, scheduleId | Notification |
| Send follow-up notification | POST | `/notifications/follow-up` | patientId, followUpRequestId | Notification |
| Get notifications by patient | GET | `/notifications/{patientId}` | patientId | Notification[] |

### 3.3 Service Interactions

Describe the collaboration patterns:

![Service Interaction Diagram](SERVICE.png)

### 3.4 Data Ownership & Boundaries

| Data Entity | Owner Service | Access Pattern          |
|-------------|---------------|-------------------------|
| User | Auth Service | CRUD via REST API |
| Patient | Patient Service | CRUD via REST API |
| MedicalStaff / Doctor / HospitalStaff | Staff Service | CRUD via REST API |
| Appointment | Appointment Service | CRUD via REST API |
| AppointmentReport | Appointment Service | CRUD via REST API |
| FollowUpRequest | Appointment Service | CRUD via REST API |
| Prescription | Medication Service | CRUD via REST API |
| PrescriptionItem | Medication Service | CRUD via REST API |
| Medication | Medication Service | CRUD via REST API |
| MedicationSchedule | Medication Service | CRUD via REST API |
| Report / MedicationIntakeLog / SymptomReport | Monitoring Service | CRUD via REST API |
| Patient (read) | Medication Service | Read via events/API |
| Patient (read) | Monitoring Service | Read via events/API |
| Patient (read) | Notification Service | Read via events/API |
| MedicationSchedule (read) | Monitoring Service | Read via events/API |
| MedicationSchedule (read) | Notification Service | Read via events/API |
| FollowUpRequest (read) | Notification Service | Read via events/API |
| Report (read) | Appointment Service | Read via events/API |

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
| Performance | API response time under 500ms for most requests; reminder notifications delivered within 1 minute of scheduled time |
| Scalability | Support up to 100 concurrent users; each microservice can be scaled independently if needed |
| Availability | 95% uptime during development and demo phases; basic error handling and service restart on failure |
| Security | JWT-based authentication, HTTPS for all API calls, role-based access control (patient/doctor/staff), basic input validation |
| Maintainability | Codebase separated by microservice with clear README per service; use of Git for version control and collaboration among 3 team members |
| Usability | Simple and intuitive UI requiring minimal technical knowledge for patients and doctors to navigate |
