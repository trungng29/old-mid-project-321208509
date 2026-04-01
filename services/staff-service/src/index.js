require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const Joi = require('joi');

const app = express();
const PORT = process.env.PORT || 5003;

// ============================================
// MIDDLEWARE
// ============================================
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================
// DATABASE CONNECTION
// ============================================
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  host: process.env.DB_HOST || 'staff-db',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'staff_service'
});

pool.query('SELECT NOW()', (err) => {
  if (err) {
    console.error('[DB] Connection error:', err.message);
  } else {
    console.log('[DB] Connected to PostgreSQL');
  }
});

// ============================================
// HEALTH CHECK
// ============================================
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'staff-service' });
});

// ============================================
// VALIDATION SCHEMAS
// ============================================
const createDoctorSchema = Joi.object({
  userId: Joi.string().uuid().required(),
  hospitalId: Joi.string().uuid().optional(),
  specialization: Joi.string().required()
});

const createHospitalStaffSchema = Joi.object({
  userId: Joi.string().uuid().required(),
  hospitalId: Joi.string().uuid().optional(),
  department: Joi.string().required()
});

// ============================================
// DATABASE INIT
// ============================================
const initDatabase = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS medical_staff (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID UNIQUE NOT NULL,
        hospital_id UUID,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS doctors (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        medical_staff_id UUID UNIQUE NOT NULL REFERENCES medical_staff(id) ON DELETE CASCADE,
        specialization VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS hospital_staff (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        medical_staff_id UUID UNIQUE NOT NULL REFERENCES medical_staff(id) ON DELETE CASCADE,
        department VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_medical_staff_user_id ON medical_staff(user_id);
      CREATE INDEX IF NOT EXISTS idx_doctors_medical_staff_id ON doctors(medical_staff_id);
      CREATE INDEX IF NOT EXISTS idx_hospital_staff_medical_staff_id ON hospital_staff(medical_staff_id);
    `);
    console.log('[DB] Tables initialized');
  } catch (error) {
    console.error('[DB] Initialization error:', error.message);
  }
};

// ============================================
// HELPER: Build enriched staff response
// ============================================
const enrichStaffRecord = async (staff) => {
  const doctorResult = await pool.query(
    'SELECT id, specialization FROM doctors WHERE medical_staff_id = $1',
    [staff.id]
  );

  const hospitalStaffResult = await pool.query(
    'SELECT id, department FROM hospital_staff WHERE medical_staff_id = $1',
    [staff.id]
  );

  const enriched = { ...staff };

  if (doctorResult.rows.length > 0) {
    enriched.staffType = 'DOCTOR';
    enriched.doctor = doctorResult.rows[0];
  } else if (hospitalStaffResult.rows.length > 0) {
    enriched.staffType = 'HOSPITAL_STAFF';
    enriched.hospitalStaff = hospitalStaffResult.rows[0];
  } else {
    enriched.staffType = 'MEDICAL_STAFF';
  }

  return enriched;
};

// ============================================
// ROUTES
// ============================================

/**
 * GET /staff
 * Query params: userId, hospitalId, staffType, page, limit
 * Output: MedicalStaff[] (enriched)
 */
app.get('/staff', async (req, res) => {
  try {
    const { userId, hospitalId, staffType, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = 'SELECT id, user_id, hospital_id, created_at, updated_at FROM medical_staff WHERE 1=1';
    const params = [];

    if (userId) {
      params.push(userId);
      query += ` AND user_id = $${params.length}`;
    }

    if (hospitalId) {
      params.push(hospitalId);
      query += ` AND hospital_id = $${params.length}`;
    }

    // Filter by staffType using JOINs if needed
    if (staffType === 'DOCTOR') {
      query += ` AND id IN (SELECT medical_staff_id FROM doctors)`;
    } else if (staffType === 'HOSPITAL_STAFF') {
      query += ` AND id IN (SELECT medical_staff_id FROM hospital_staff)`;
    }

    query += ` ORDER BY created_at DESC`;
    params.push(parseInt(limit));
    query += ` LIMIT $${params.length}`;
    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const result = await pool.query(query, params);

    // Enrich each staff record with doctor/hospital_staff details
    const enriched = await Promise.all(result.rows.map(enrichStaffRecord));

    res.status(200).json({
      data: enriched,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: enriched.length
      }
    });
  } catch (error) {
    console.error('[GET STAFF ERROR]', error.message);
    res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
});

/**
 * GET /staff/:id
 * Output: MedicalStaff (enriched)
 */
app.get('/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'SELECT id, user_id, hospital_id, created_at, updated_at FROM medical_staff WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Not Found', message: 'Staff member not found' });
    }

    const enriched = await enrichStaffRecord(result.rows[0]);
    res.status(200).json(enriched);
  } catch (error) {
    console.error('[GET STAFF BY ID ERROR]', error.message);
    res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
});

/**
 * POST /staff/doctors
 * Input: userId, hospitalId, specialization
 * Output: Doctor (with MedicalStaff)
 */
app.post('/staff/doctors', async (req, res) => {
  const client = await pool.connect();
  try {
    const { error, value } = createDoctorSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        details: error.details.map(e => ({ field: e.path.join('.'), message: e.message }))
      });
    }

    const { userId, hospitalId, specialization } = value;

    // Check if medical staff already exists for this user
    const existing = await client.query('SELECT id FROM medical_staff WHERE user_id = $1', [userId]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Conflict', message: 'Staff profile already exists for this user' });
    }

    await client.query('BEGIN');

    // Create medical_staff record
    const staffResult = await client.query(
      `INSERT INTO medical_staff (user_id, hospital_id)
       VALUES ($1, $2)
       RETURNING id, user_id, hospital_id, created_at, updated_at`,
      [userId, hospitalId || null]
    );

    const staff = staffResult.rows[0];

    // Create doctor record
    const doctorResult = await client.query(
      `INSERT INTO doctors (medical_staff_id, specialization)
       VALUES ($1, $2)
       RETURNING id, medical_staff_id, specialization, created_at, updated_at`,
      [staff.id, specialization]
    );

    await client.query('COMMIT');

    res.status(201).json({
      id: staff.id,
      userId: staff.user_id,
      hospitalId: staff.hospital_id,
      staffType: 'DOCTOR',
      doctor: doctorResult.rows[0],
      createdAt: staff.created_at,
      updatedAt: staff.updated_at
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[CREATE DOCTOR ERROR]', error.message);
    res.status(500).json({ error: 'Internal Server Error', message: error.message });
  } finally {
    client.release();
  }
});

/**
 * POST /staff/hospital-staff
 * Input: userId, hospitalId, department
 * Output: HospitalStaff (with MedicalStaff)
 */
app.post('/staff/hospital-staff', async (req, res) => {
  const client = await pool.connect();
  try {
    const { error, value } = createHospitalStaffSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        details: error.details.map(e => ({ field: e.path.join('.'), message: e.message }))
      });
    }

    const { userId, hospitalId, department } = value;

    // Check if medical staff already exists for this user
    const existing = await client.query('SELECT id FROM medical_staff WHERE user_id = $1', [userId]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Conflict', message: 'Staff profile already exists for this user' });
    }

    await client.query('BEGIN');

    // Create medical_staff record
    const staffResult = await client.query(
      `INSERT INTO medical_staff (user_id, hospital_id)
       VALUES ($1, $2)
       RETURNING id, user_id, hospital_id, created_at, updated_at`,
      [userId, hospitalId || null]
    );

    const staff = staffResult.rows[0];

    // Create hospital_staff record
    const hospitalStaffResult = await client.query(
      `INSERT INTO hospital_staff (medical_staff_id, department)
       VALUES ($1, $2)
       RETURNING id, medical_staff_id, department, created_at, updated_at`,
      [staff.id, department]
    );

    await client.query('COMMIT');

    res.status(201).json({
      id: staff.id,
      userId: staff.user_id,
      hospitalId: staff.hospital_id,
      staffType: 'HOSPITAL_STAFF',
      hospitalStaff: hospitalStaffResult.rows[0],
      createdAt: staff.created_at,
      updatedAt: staff.updated_at
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[CREATE HOSPITAL STAFF ERROR]', error.message);
    res.status(500).json({ error: 'Internal Server Error', message: error.message });
  } finally {
    client.release();
  }
});

// ============================================
// 404 HANDLER
// ============================================
app.all('*', (req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
    availableRoutes: [
      'GET /staff',
      'GET /staff/:id',
      'POST /staff/doctors',
      'POST /staff/hospital-staff'
    ]
  });
});

// ============================================
// ERROR HANDLER
// ============================================
app.use((err, req, res, next) => {
  console.error('[UNHANDLED ERROR]', err);
  res.status(err.status || 500).json({ error: 'Internal Server Error', message: err.message });
});

// ============================================
// START SERVER
// ============================================
const { startGrpcServer } = require('./grpc-server');

const startServer = async () => {
  await initDatabase();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n👨‍⚕️ Staff Service REST listening on port ${PORT}`);
    console.log(`📊 Database: ${process.env.DB_HOST || 'staff-db'}:${process.env.DB_PORT || 5432}`);
    console.log(`📖 Available at: http://localhost:${PORT}/health\n`);
  });

  await startGrpcServer(pool);

  process.on('SIGTERM', () => {
    console.log('\n[SIGTERM] Shutting down gracefully...');
    pool.end();
    process.exit(0);
  });

  process.on('SIGINT', () => {
    console.log('\n[SIGINT] Shutting down gracefully...');
    pool.end();
    process.exit(0);
  });
};

startServer().catch(err => {
  console.error('[STARTUP ERROR]', err);
  process.exit(1);
});
