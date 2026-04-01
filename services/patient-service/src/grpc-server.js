const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');

const GRPC_PORT = process.env.GRPC_PORT || 50002;

// Load proto file
const protoPath = path.join(__dirname, '../../docs/api-specs/patient-service.proto');
const packageDefinition = protoLoader.loadSync(protoPath, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const patientProto = grpc.loadPackageDefinition(packageDefinition);

let poolRef = null;

const setPool = (pool) => {
  poolRef = pool;
};

// ============================================
// gRPC SERVICE IMPLEMENTATION
// ============================================

/**
 * GetPatient RPC Handler
 * Input: patient_id (string)
 * Output: Patient object
 */
const getPatient = async (call, callback) => {
  try {
    const { patient_id } = call.request;

    if (!patient_id) {
      const error = new Error('patient_id is required');
      error.code = grpc.status.INVALID_ARGUMENT;
      return callback(error);
    }

    const result = await poolRef.query(
      'SELECT id, user_id, height, weight, blood_type, created_at, updated_at FROM patients WHERE id = $1',
      [patient_id]
    );

    if (result.rows.length === 0) {
      const error = new Error('Patient not found');
      error.code = grpc.status.NOT_FOUND;
      return callback(error);
    }

    const patient = result.rows[0];
    callback(null, {
      id: patient.id,
      user_id: patient.user_id,
      height: patient.height || 0,
      weight: patient.weight || 0,
      blood_type: patient.blood_type || '',
      created_at: patient.created_at ? patient.created_at.toISOString() : '',
      updated_at: patient.updated_at ? patient.updated_at.toISOString() : ''
    });
  } catch (error) {
    console.error('[gRPC GetPatient Error]', error.message);
    const grpcError = new Error('Internal error');
    grpcError.code = grpc.status.INTERNAL;
    callback(grpcError);
  }
};

// ============================================
// START gRPC SERVER
// ============================================

const startGrpcServer = async (pool) => {
  setPool(pool);
  try {
    const server = new grpc.Server();

    server.addService(patientProto.patient.PatientService.service, {
      GetPatient: getPatient
    });

    const address = `0.0.0.0:${GRPC_PORT}`;
    server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, port) => {
      if (err) {
        console.error('[gRPC] Bind error:', err.message);
        process.exit(1);
      }
      server.start();
      console.log(`🏥 Patient Service gRPC listening on port ${GRPC_PORT}`);
    });

    process.on('SIGTERM', () => {
      server.tryShutdown(() => console.log('[gRPC] Server shutdown complete'));
    });

    process.on('SIGINT', () => {
      server.tryShutdown(() => console.log('[gRPC] Server shutdown complete'));
    });

    return server;
  } catch (error) {
    console.error('[gRPC Startup Error]', error.message);
    process.exit(1);
  }
};

module.exports = { startGrpcServer };
