require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const Joi = require('joi');

const app = express();
const PORT = process.env.PORT || 5002;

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
  host: process.env.DB_HOST || 'patient-db',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'patient_service'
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
  res.status(200).json({ status: 'ok', service: 'patient-service' });
});

// ============================================
// VALIDATION SCHEMAS
// ============================================
const createPatientSchema = Joi.object({
  userId: Joi.string().uuid().required(),
  height: Joi.number().positive().optional(),
  weight: Joi.number().positive().optional(),
  bloodType: Joi.string().valid('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-').optional()
});

const updatePatientSchema = Joi.object({
  height: Joi.number().positive().optional(),
  weight: Joi.number().positive().optional(),
  bloodType: Joi.string().valid('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-').optional()
}).min(1);

// ============================================
// DATABASE INIT
// ============================================
const initDatabase = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS patients (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID UNIQUE NOT NULL,
        height DECIMAL(5,2),
        weight DECIMAL(5,2),
        blood_type VARCHAR(5),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_patients_user_id ON patients(user_id);
    `);
    console.log('[DB] Tables initialized');
  } catch (error) {
    console.error('[DB] Initialization error:', error.message);
  }
};

// ============================================
// ROUTES
// ============================================

/**
 * GET /patients
 * Query params: userId, bloodType, page, limit
 * Output: Patient[]
 */
app.get('/patients', async (req, res) => {
  try {
    const { userId, bloodType, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = 'SELECT id, user_id, height, weight, blood_type, created_at, updated_at FROM patients WHERE 1=1';
    const params = [];

    if (userId) {
      params.push(userId);
      query += ` AND user_id = $${params.length}`;
    }

    if (bloodType) {
      params.push(bloodType);
      query += ` AND blood_type = $${params.length}`;
    }

    query += ` ORDER BY created_at DESC`;
    params.push(parseInt(limit));
    query += ` LIMIT $${params.length}`;
    params.push(offset);
    query += ` OFFSET $${params.length}`;

    const result = await pool.query(query, params);

    res.status(200).json({
      data: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: result.rows.length
      }
    });
  } catch (error) {
    console.error('[GET PATIENTS ERROR]', error.message);
    res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
});

/**
 * GET /patients/:id
 * Output: Patient
 */
app.get('/patients/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'SELECT id, user_id, height, weight, blood_type, created_at, updated_at FROM patients WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Not Found', message: 'Patient not found' });
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error('[GET PATIENT ERROR]', error.message);
    res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
});

/**
 * POST /patients
 * Input: userId, height, weight, bloodType
 * Output: Patient
 */
app.post('/patients', async (req, res) => {
  try {
    const { error, value } = createPatientSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        details: error.details.map(e => ({ field: e.path.join('.'), message: e.message }))
      });
    }

    const { userId, height, weight, bloodType } = value;

    // Check if patient profile already exists for this userId
    const existing = await pool.query('SELECT id FROM patients WHERE user_id = $1', [userId]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Conflict', message: 'Patient profile already exists for this user' });
    }

    const result = await pool.query(
      `INSERT INTO patients (user_id, height, weight, blood_type)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, height, weight, blood_type, created_at, updated_at`,
      [userId, height || null, weight || null, bloodType || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('[CREATE PATIENT ERROR]', error.message);
    res.status(500).json({ error: 'Internal Server Error', message: error.message });
  }
});

/**
 * PUT /patients/:id
 * Input: height, weight, bloodType
 * Output: Patient
 */
app.put('/patients/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { error, value } = updatePatientSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: 'Validation Error',
        details: error.details.map(e => ({ field: e.path.join('.'), message: e.message }))
      });
    }

    // Check existence
    const existing = await pool.query('SELECT id FROM patients WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Not Found', message: 'Patient not found' });
    }

    const fields = [];
    const params = [];

    if (value.height !== undefined) {
      params.push(value.height);
      fields.push(`height = $${params.length}`);
    }
    if (value.weight !== undefined) {
      params.push(value.weight);
      fields.push(`weight = $${params.length}`);
    }
    if (value.bloodType !== undefined) {
      params.push(value.bloodType);
      fields.push(`blood_type = $${params.length}`);
    }

    params.push(new Date());
    fields.push(`updated_at = $${params.length}`);

    params.push(id);
    const query = `UPDATE patients SET ${fields.join(', ')} WHERE id = $${params.length} RETURNING id, user_id, height, weight, blood_type, created_at, updated_at`;

    const result = await pool.query(query, params);
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error('[UPDATE PATIENT ERROR]', error.message);
    res.status(500).json({ error: 'Internal Server Error', message: error.message });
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
      'GET /patients',
      'GET /patients/:id',
      'POST /patients',
      'PUT /patients/:id'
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
    console.log(`\n🏥 Patient Service REST listening on port ${PORT}`);
    console.log(`📊 Database: ${process.env.DB_HOST || 'patient-db'}:${process.env.DB_PORT || 5432}`);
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
