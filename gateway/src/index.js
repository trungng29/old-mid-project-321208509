require('dotenv').config();

const express = require('express');
const cors = require('cors');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const Joi = require('joi');

const app = express();
const PORT = process.env.PORT || 8080;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// ============================================
// MIDDLEWARE
// ============================================

app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================
// SERVICE URLS
// ============================================
const SERVICES = {
  auth:         process.env.AUTH_SERVICE_URL         || 'http://auth-service:5001',
  patient:      process.env.PATIENT_SERVICE_URL      || 'http://patient-service:5002',
  staff:        process.env.STAFF_SERVICE_URL        || 'http://staff-service:5003',
  appointment:  process.env.APPOINTMENT_SERVICE_URL  || 'http://appointment-service:5004',
  medication:   process.env.MEDICATION_SERVICE_URL   || 'http://medication-service:5005',
  monitoring:   process.env.MONITORING_SERVICE_URL   || 'http://monitoring-service:5006',
  notification: process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:5007'
};

// ============================================
// ROUTE DEFINITIONS WITH VALIDATION & RBAC
// Format: 'METHOD /path': { service, validation, requiresAuth, allowedRoles }
// ============================================
const ROUTE_DEFINITIONS = {
  // ========== AUTH SERVICE ==========
  'POST /auth/register': {
    service: 'auth',
    validation: {
      name: Joi.string().required(),
      email: Joi.string().email().required(),
      password: Joi.string().min(6).required(),
      role: Joi.string().valid('PATIENT', 'DOCTOR', 'STAFF').required()
    },
    requiresAuth: false
  },
  'POST /auth/login': {
    service: 'auth',
    validation: {
      username: Joi.string().required(),
      password: Joi.string().required()
    },
    requiresAuth: false
  },
  'POST /auth/logout': {
    service: 'auth',
    requiresAuth: true
  },

  // ========== PATIENT SERVICE ==========
  'GET /patients': {
    service: 'patient',
    requiresAuth: true
  },
  'GET /patients/:id': {
    service: 'patient',
    requiresAuth: true
  },
  'POST /patients': {
    service: 'patient',
    validation: {
      userId: Joi.string().required(),
      height: Joi.number().positive(),
      weight: Joi.number().positive(),
      bloodType: Joi.string()
    },
    requiresAuth: true,
    allowedRoles: ['DOCTOR', 'STAFF']
  },
  'PUT /patients/:id': {
    service: 'patient',
    validation: {
      height: Joi.number().positive(),
      weight: Joi.number().positive(),
      bloodType: Joi.string()
    },
    requiresAuth: true,
    allowedRoles: ['DOCTOR', 'STAFF', 'PATIENT']
  },

  // ========== STAFF SERVICE ==========
  'GET /staff': {
    service: 'staff',
    requiresAuth: true
  },
  'GET /staff/:id': {
    service: 'staff',
    requiresAuth: true
  },
  'POST /staff/doctors': {
    service: 'staff',
    validation: {
      userId: Joi.string().required(),
      hospitalId: Joi.string().required(),
      specialization: Joi.string().required()
    },
    requiresAuth: true,
    allowedRoles: ['DOCTOR', 'STAFF']
  },
  'POST /staff/hospital-staff': {
    service: 'staff',
    validation: {
      userId: Joi.string().required(),
      hospitalId: Joi.string().required(),
      department: Joi.string().required()
    },
    requiresAuth: true,
    allowedRoles: ['STAFF']
  },

  // ========== APPOINTMENT SERVICE ==========
  'GET /appointments': {
    service: 'appointment',
    requiresAuth: true
  },
  'GET /appointments/:id': {
    service: 'appointment',
    requiresAuth: true
  },
  'POST /appointments': {
    service: 'appointment',
    validation: {
      patientId: Joi.string().required(),
      appointmentDate: Joi.string().required(),
      startTime: Joi.string().required(),
      endTime: Joi.string().required()
    },
    requiresAuth: true,
    allowedRoles: ['DOCTOR', 'STAFF']
  },
  'PUT /appointments/:id': {
    service: 'appointment',
    validation: {
      appointmentDate: Joi.string(),
      startTime: Joi.string(),
      endTime: Joi.string(),
      status: Joi.string()
    },
    requiresAuth: true,
    allowedRoles: ['DOCTOR', 'STAFF']
  },
  'POST /appointments/:id/report': {
    service: 'appointment',
    validation: {
      diagnosisName: Joi.string().required(),
      diagnosisDescription: Joi.string(),
      treatmentMethod: Joi.string(),
      treatmentDescription: Joi.string()
    },
    requiresAuth: true,
    allowedRoles: ['DOCTOR']
  },
  'GET /appointments/:id/report': {
    service: 'appointment',
    requiresAuth: true
  },
  'POST /appointments/:id/follow-up': {
    service: 'appointment',
    validation: {
      requestedDate: Joi.string().required(),
      reason: Joi.string()
    },
    requiresAuth: true,
    allowedRoles: ['DOCTOR', 'STAFF']
  },
  'GET /appointments/:id/follow-up': {
    service: 'appointment',
    requiresAuth: true
  },

  // ========== MEDICATION SERVICE ==========
  'GET /medications': {
    service: 'medication',
    requiresAuth: true
  },
  'GET /medications/:id': {
    service: 'medication',
    requiresAuth: true
  },
  'POST /medications': {
    service: 'medication',
    validation: {
      name: Joi.string().required(),
      form: Joi.string(),
      unit: Joi.string()
    },
    requiresAuth: true,
    allowedRoles: ['DOCTOR']
  },
  'POST /prescriptions': {
    service: 'medication',
    validation: {
      appointmentReportId: Joi.string().required()
    },
    requiresAuth: true,
    allowedRoles: ['DOCTOR']
  },
  'GET /prescriptions/:id': {
    service: 'medication',
    requiresAuth: true
  },
  'POST /prescriptions/:id/items': {
    service: 'medication',
    validation: {
      medicationId: Joi.string().required(),
      dosage: Joi.string().required(),
      frequency: Joi.string().required(),
      duration: Joi.string().required()
    },
    requiresAuth: true,
    allowedRoles: ['DOCTOR']
  },
  'GET /prescriptions/:id/items': {
    service: 'medication',
    requiresAuth: true
  },
  'GET /schedules': {
    service: 'medication',
    requiresAuth: true
  },
  'PUT /schedules/:id/confirm': {
    service: 'medication',
    validation: {
      confirmedAt: Joi.string()
    },
    requiresAuth: true,
    allowedRoles: ['PATIENT']
  },

  // ========== MONITORING SERVICE ==========
  'POST /media-evidence': {
    service: 'monitoring',
    validation: {
      referenceId: Joi.string().required(),
      referenceType: Joi.string().valid('MEDICATION_SCHEDULE', 'SYMPTOM_REPORT').required(),
      imageUrl: Joi.string().uri().allow(''),
      videoUrl: Joi.string().uri().allow('')
    },
    requiresAuth: true,
    allowedRoles: ['PATIENT']
  },
  'GET /media-evidence': {
    service: 'monitoring',
    requiresAuth: true
  },
  'POST /symptom-reports': {
    service: 'monitoring',
    validation: {
      appointmentReportId: Joi.string().required(),
      response: Joi.string().required(),
      source: Joi.string().valid('SCHEDULE_REQUIRED').required()
    },
    requiresAuth: true,
    allowedRoles: ['PATIENT']
  },
  'POST /symptom-reports/self': {
    service: 'monitoring',
    validation: {
      appointmentReportId: Joi.string().required(),
      response: Joi.string().required(),
      source: Joi.string().valid('PATIENT_INITIATED').required()
    },
    requiresAuth: true,
    allowedRoles: ['PATIENT']
  },
  'GET /symptom-reports': {
    service: 'monitoring',
    requiresAuth: true
  },

  // ========== NOTIFICATION SERVICE ==========
  'GET /notifications/:recipientId': {
    service: 'notification',
    requiresAuth: true
  },
  'PUT /notifications/:id/read': {
    service: 'notification',
    validation: {
      readAt: Joi.string()
    },
    requiresAuth: true
  }
};

// Helper function to match route pattern
const matchRoutePattern = (method, path) => {
  for (const [pattern, config] of Object.entries(ROUTE_DEFINITIONS)) {
    const [patternMethod, patternPath] = pattern.split(' ');
    if (patternMethod !== method) continue;

    // Convert /path/:id to regex /path/[\w-]+
    const regex = new RegExp(`^${patternPath.replace(/:\w+/g, '[\\w-]+')}$`);
    if (regex.test(path)) {
      return config;
    }
  }
  return null;
};

// ============================================
// PUBLIC ROUTES (no token required)
// ============================================
const PUBLIC_ROUTES = [
  { method: 'POST', path: '/auth/register' },
  { method: 'POST', path: '/auth/login'    },
  { method: 'GET',  path: '/health'        },
  { method: 'GET',  path: '/'              }
];

const isPublicRoute = (method, path) => {
  return PUBLIC_ROUTES.some(
    route => route.method === method && route.path === path
  );
};

// ============================================
// JWT VERIFICATION MIDDLEWARE
// ============================================
const verifyToken = (req, res, next) => {
  if (isPublicRoute(req.method, req.path)) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing or invalid authorization header. Use: Authorization: Bearer <token>'
    });
  }

  const token = authHeader.slice(7);

  try {
    // JWT payload phải chứa { userId, role } - đồng bộ với Auth Service
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.userId || !decoded.role) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Invalid token payload: missing userId or role'
      });
    }

    req.user = decoded;
    next();
  } catch (error) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'Invalid or expired token',
      details: error.message
    });
  }
};

app.use(verifyToken);

// ============================================
// HEALTH CHECK & ROOT
// ============================================
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'api-gateway',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

app.get('/', (req, res) => {
  res.status(200).json({
    message: 'Welcome to API Gateway',
    service: 'api-gateway',
    availableServices: Object.keys(SERVICES),
    documentation: 'Check readme.md for API documentation'
  });
});

// ============================================
// PROXY REQUEST HANDLER
// ============================================
const forwardRequest = async (req, res, serviceUrl, serviceName) => {
  try {
    // Dùng originalUrl để giữ nguyên query string (?page=1&limit=10...)
    const targetUrl = `${serviceUrl}${req.originalUrl}`;

    const headers = {
      'Content-Type': 'application/json'
    };

    // Inject user context vào header cho downstream services
    if (req.user) {
      headers['X-User-ID']   = req.user.userId;
      headers['X-User-Role'] = req.user.role;
    }

    // Forward Authorization header để downstream tự verify nếu cần
    if (req.headers.authorization) {
      headers['Authorization'] = req.headers.authorization;
    }

    const config = {
      method: req.method,
      url: targetUrl,
      headers,
      validateStatus: () => true, // Không throw lỗi với bất kỳ HTTP status nào
      timeout: 30000
    };

    // Gắn body cho các method có body
    if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body) {
      config.data = req.body;
    }

    console.log(`[GATEWAY] ${req.method} ${req.originalUrl} → ${serviceName} (${targetUrl})`);

    const response = await axios(config);

    // Copy response headers (bỏ qua hop-by-hop headers)
    const HOP_BY_HOP = ['content-encoding', 'transfer-encoding', 'connection', 'keep-alive'];
    Object.entries(response.headers).forEach(([key, value]) => {
      if (!HOP_BY_HOP.includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });

    res.status(response.status).send(response.data);

  } catch (error) {
    console.error(`[GATEWAY ERROR] ${serviceName}: ${error.message}`);

    res.status(502).json({
      error: 'Bad Gateway',
      message: `Service unavailable: ${serviceName}`,
      details: error.message,
      path: req.originalUrl,
      method: req.method
    });
  }
};

// ============================================
// ROUTING & REQUEST HANDLER
// ============================================
app.use((req, res, next) => {
  const routeConfig = matchRoutePattern(req.method, req.path);
  
  if (!routeConfig) {
    return res.status(404).json({
      error: 'Not Found',
      message: `Route ${req.method} ${req.path} not found`,
      availableRoutes: Object.keys(ROUTE_DEFINITIONS)
    });
  }

  // 1. INPUT VALIDATION (if validation schema exists)
  if (routeConfig.validation) {
    const schema = Joi.object(routeConfig.validation);
    const { error, value } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Validation failed',
        details: error.details.map(e => ({
          field: e.path.join('.'),
          message: e.message
        }))
      });
    }
  }

  // 2. RBAC ENFORCEMENT (if allowedRoles is specified)
  if (routeConfig.allowedRoles && req.user) {
    if (!routeConfig.allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `User role '${req.user.role}' is not allowed to access this endpoint`,
        allowedRoles: routeConfig.allowedRoles
      });
    }
  }

  // 3. FORWARD REQUEST
  forwardRequest(req, res, SERVICES[routeConfig.service], routeConfig.service);
});

// ============================================
// LEGACY WILDCARD ROUTES (for backward compatibility with unregistered endpoints)
// ============================================
app.all('/auth*', (req, res) => {
  forwardRequest(req, res, SERVICES.auth, 'auth-service');
});

app.all('/patients*', (req, res) => {
  forwardRequest(req, res, SERVICES.patient, 'patient-service');
});

app.all('/staff*', (req, res) => {
  forwardRequest(req, res, SERVICES.staff, 'staff-service');
});

app.all('/appointments*', (req, res) => {
  forwardRequest(req, res, SERVICES.appointment, 'appointment-service');
});

app.all('/medications*', (req, res) => {
  forwardRequest(req, res, SERVICES.medication, 'medication-service');
});

app.all('/prescriptions*', (req, res) => {
  forwardRequest(req, res, SERVICES.medication, 'medication-service');
});

app.all('/schedules*', (req, res) => {
  forwardRequest(req, res, SERVICES.medication, 'medication-service');
});

app.all('/media-evidence*', (req, res) => {
  forwardRequest(req, res, SERVICES.monitoring, 'monitoring-service');
});

app.all('/symptom-reports*', (req, res) => {
  forwardRequest(req, res, SERVICES.monitoring, 'monitoring-service');
});

app.all('/notifications*', (req, res) => {
  forwardRequest(req, res, SERVICES.notification, 'notification-service');
});

// ============================================
// GLOBAL ERROR HANDLER
// ============================================
app.use((err, req, res, next) => {
  console.error('[GATEWAY UNHANDLED ERROR]', err);
  res.status(err.status || 500).json({
    error: 'Internal Server Error',
    message: err.message,
    timestamp: new Date().toISOString()
  });
});

// ============================================
// START SERVER
// ============================================
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🌉 API Gateway listening on port ${PORT}`);
  console.log('\n📍 Service Mapping:');
  Object.entries(SERVICES).forEach(([name, url]) => {
    console.log(`   ${name.padEnd(15)} → ${url}`);
  });
  console.log('\n🔓 Public Routes:');
  PUBLIC_ROUTES.forEach(r => console.log(`   ${r.method.padEnd(6)} ${r.path}`));
  console.log('\n✅ Available at:  http://localhost:' + PORT);
  console.log('📖 Health Check: http://localhost:' + PORT + '/health\n');
});