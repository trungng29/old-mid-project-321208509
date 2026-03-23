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
| Auth Service | Handle user registration, login, and role-based access control | Utility |
| Patient Service | Manage patient profiles, medical background, and doctor assignments | Entity |
| Doctor Service | Manage doctor and hospital staff profiles | Entity |
| Medication Service | Create and manage medication schedules per patient | Entity |
| Notification Service | Send automated medication reminders and appointment alerts to patients | Task |
| Monitoring Service | Collect and store patient symptom reports, flag abnormal data for review | Task |
| Appointment Service | Schedule, update, and track follow-up appointments | Entity |
| Alert Service | Generate and deliver alerts to doctors and hospital staff based on patient behavior | Task |
| API Gateway | Handle API routing, load balancing, and request aggregation across all services | Utility |

### 3.2 Service Capabilities (Interface Design)

**Auth Service:**

| Capability          | Method | Endpoint        | Input              | Output            |
|---------------------|--------|-----------------|--------------------|--------------------|
| Register user | POST | `/auth/register` | name, email, password, role | User |
| Login | POST | `/auth/login` | email, password | JWT token |
| Logout | POST | `/auth/logout` | JWT token | Success message |
| Verify token | GET | `/auth/verify` | JWT token | User role & id |

**Patient Service:**

| Capability          | Method | Endpoint        | Input              | Output            |
|---------------------|--------|-----------------|--------------------|--------------------|
| Get all patients | GET | `/patients` | query params | Patient[] |
| Get patient by ID | GET | `/patients/{id}` | patientId | Patient |
| Create patient profile | POST | `/patients` | Patient body | Patient |
| Update patient profile | PUT | `/patients/{id}` | Patient body | Patient |

**Doctor Service:**

| Capability          | Method | Endpoint        | Input              | Output            |
|---------------------|--------|-----------------|--------------------|--------------------|
| Get all doctors | GET | `/doctors` | query params | Doctor[] |
| Get doctor by ID | GET | `/doctors/{id}` | doctorId | Doctor |
| Create doctor profile | POST | `/doctors` | Doctor body | Doctor |
| Update doctor profile | PUT | `/doctors/{id}` | Doctor body | Doctor |

**Medication Service:**

| Capability          | Method | Endpoint        | Input              | Output            |
|---------------------|--------|-----------------|--------------------|--------------------|
| Get medication schedules | GET | `/medications` | patientId | MedicationSchedule[] |
| Get schedule by ID | GET | `/medications/{id}` | scheduleId | MedicationSchedule |
| Create medication schedule | POST | `/medications` | MedicationSchedule body | MedicationSchedule |
| Update medication schedule | PUT | `/medications/{id}` | MedicationSchedule body | MedicationSchedule |
| Delete medication schedule | DELETE | `/medications/{id}` | scheduleId | Success message |

**Notification Service:**

| Capability          | Method | Endpoint        | Input              | Output            |
|---------------------|--------|-----------------|--------------------|--------------------|
| Send medication reminder | POST | `/notifications/medication` | patientId, scheduleId, reminderTime | Notification |
| Send appointment reminder | POST | `/notifications/appointment` | patientId, appointmentId | Notification |
| Get notifications by patient | GET | `/notifications/{patientId}` | patientId | Notification[] |
| Update notification status | PUT | `/notifications/{id}` | status (sent/confirmed/missed) | Notification |

**Monitoring Service:**

| Capability          | Method | Endpoint        | Input              | Output            |
|---------------------|--------|-----------------|--------------------|--------------------|
| Submit symptom report | POST | `/monitoring/reports` | patientId, symptoms, severity | SymptomReport |
| Get reports by patient | GET | `/monitoring/reports/{patientId}` | patientId | SymptomReport[] |
| Get report by ID | GET | `/monitoring/reports/{id}` | reportId | SymptomReport |
| Flag abnormal report | PUT | `/monitoring/reports/{id}/flag` | reportId | SymptomReport |

**Appointment Service:**

| Capability          | Method | Endpoint        | Input              | Output            |
|---------------------|--------|-----------------|--------------------|--------------------|
| Get all appointments | GET | `/appointments` | patientId / doctorId | Appointment[] |
| Get appointment by ID | GET | `/appointments/{id}` | appointmentId | Appointment |
| Create appointment | POST | `/appointments` | Appointment body | Appointment |
| Update appointment | PUT | `/appointments/{id}` | Appointment body | Appointment |
| Cancel appointment | DELETE | `/appointments/{id}` | appointmentId | Success message |

**Alert Service:**

| Capability          | Method | Endpoint        | Input              | Output            |
|---------------------|--------|-----------------|--------------------|--------------------|
| Generate alert | POST | `/alerts` | patientId, alertType, message | Alert |
| Get alerts by recipient | GET | `/alerts/{recipientId}` | recipientId | Alert[] |
| Mark alert as read | PUT | `/alerts/{id}/read` | alertId | Alert |

### 3.3 Service Interactions

Describe the collaboration patterns:

@startuml
skinparam sequenceArrowThickness 1.5
skinparam participantFontSize 13
skinparam noteFontSize 12

actor Client
boundary "API Gateway" as GW
control "Auth Service" as AU
entity "Medication Service" as ME
entity "Appointment Service" as AP
control "Notification Service" as NO
control "Monitoring Service" as MO
control "Alert Service" as AL
database "Database" as DB

group Scenario 1: Login
    autonumber 1
    Client -> GW : POST /auth/login
    activate GW
    GW -> AU : Forward credentials
    activate AU
    AU -> DB : Query user by email
    activate DB
    DB --> AU : User record
    deactivate DB
    AU --> GW : JWT token + role
    deactivate AU
    GW --> Client : JWT token
    deactivate GW
end

group Scenario 2: Doctor creates medication & appointment schedule
    autonumber 1
    Client -> GW : POST /medications
    activate GW
    GW -> ME : Create medication schedule
    activate ME
    ME -> DB : INSERT medication schedule
    activate DB
    DB --> ME : Schedule ID
    deactivate DB
    ME -> NO : Register reminder (scheduleId)
    activate NO
    NO -> DB : INSERT reminder job
    activate DB
    DB --> NO : OK
    deactivate DB
    deactivate NO
    ME --> GW : Schedule created
    deactivate ME

    Client -> GW : POST /appointments
    activate GW
    GW -> AP : Create appointment
    activate AP
    AP -> DB : INSERT appointment
    activate DB
    DB --> AP : Appointment ID
    deactivate DB
    AP -> NO : Register reminder (appointmentId)
    activate NO
    NO -> DB : INSERT reminder job
    activate DB
    DB --> NO : OK
    deactivate DB
    deactivate NO
    AP --> GW : Appointment created
    deactivate AP
    GW --> Client : Success
    deactivate GW
end

group Scenario 3: Medication reminder & patient response
    autonumber 1
    activate NO
    NO -> DB : Query due reminders
    activate DB
    DB --> NO : Reminder list
    deactivate DB
    NO -> Client : Send medication reminder
    deactivate NO

    Client -> GW : PUT /notifications/{id} - confirmed
    activate GW
    GW -> NO : Update status
    activate NO
    NO -> DB : UPDATE status = confirmed
    activate DB
    DB --> NO : OK
    deactivate DB
    deactivate NO
    GW --> Client : OK
    deactivate GW

    note over NO : Missed dose detected
    activate NO
    NO -> DB : UPDATE status = missed
    activate DB
    DB --> NO : OK
    deactivate DB
    NO -> AL : Trigger: missed dose
    activate AL
    AL -> DB : INSERT alert record
    activate DB
    DB --> AL : OK
    deactivate DB
    AL -> Client : Alert doctor / staff
    deactivate AL
    deactivate NO
end

group Scenario 4: Patient reports symptoms → Alert
    autonumber 1
    Client -> GW : POST /monitoring/reports
    activate GW
    GW -> MO : Submit symptom report
    activate MO
    MO -> DB : INSERT symptom report
    activate DB
    DB --> MO : Report ID
    deactivate DB
    MO -> MO : Check severity
    MO -> DB : UPDATE flagged = true
    activate DB
    DB --> MO : OK
    deactivate DB
    MO --> GW : Submitted (flagged)
    GW --> Client : Submitted
    deactivate GW
    MO -> AL : Trigger: abnormal symptom
    activate AL
    AL -> DB : INSERT alert record
    activate DB
    DB --> AL : OK
    deactivate DB
    AL -> Client : Alert doctor / staff
    deactivate AL
    deactivate MO
end
@enduml

### 3.4 Data Ownership & Boundaries

| Data Entity | Owner Service | Access Pattern          |
|-------------|---------------|-------------------------|
| User | Auth Service | CRUD via REST API |
| Patient | Patient Service | CRUD via REST API |
| Doctor | Doctor Service | CRUD via REST API |
| Hospital Staff | Doctor Service | CRUD via REST API |
| Medication Schedule | Medication Service | CRUD via REST API |
| Reminder | Notification Service | CRUD via REST API |
| Symptom Report | Monitoring Service | CRUD via REST API |
| Appointment | Appointment Service | CRUD via REST API |
| Alert | Alert Service | CRUD via REST API |
| Patient (read) | Medication Service | Read via events/API |
| Patient (read) | Notification Service | Read via events/API |
| Patient (read) | Monitoring Service | Read via events/API |
| Patient (read) | Appointment Service | Read via events/API |
| Patient (read) | Alert Service | Read via events/API |
| Medication Schedule (read) | Notification Service | Read via events/API |
| Appointment (read) | Notification Service | Read via events/API |
| Symptom Report (read) | Alert Service | Read via events/API |
| Reminder (read) | Alert Service | Read via events/API |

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
