const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');

const GRPC_PORT = process.env.GRPC_PORT || 50003;

// Load proto file
const protoPath = path.join(__dirname, '../../docs/api-specs/staff-service.proto');

const packageDefinition = protoLoader.loadSync(protoPath, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const staffProto = grpc.loadPackageDefinition(packageDefinition);

let poolRef = null;

const setPool = (pool) => {
  poolRef = pool;
};

// ============================================
// gRPC SERVICE IMPLEMENTATION
// ============================================

/**
 * GetStaff RPC Handler
 * Input: staff_id (string) — this is MedicalStaff.id
 * Output: MedicalStaffResponse (enriched with doctor or hospital staff details)
 */
const getStaff = async (call, callback) => {
  try {
    const { staff_id } = call.request;

    if (!staff_id) {
      const error = new Error('staff_id is required');
      error.code = grpc.status.INVALID_ARGUMENT;
      return callback(error);
    }

    // Get base medical staff record
    const staffResult = await poolRef.query(
      'SELECT id, user_id, hospital_id, created_at, updated_at FROM medical_staff WHERE id = $1',
      [staff_id]
    );

    if (staffResult.rows.length === 0) {
      const error = new Error('Staff not found');
      error.code = grpc.status.NOT_FOUND;
      return callback(error);
    }

    const staff = staffResult.rows[0];

    // Try to find doctor details
    const doctorResult = await poolRef.query(
      'SELECT specialization FROM doctors WHERE medical_staff_id = $1',
      [staff_id]
    );

    // Try to find hospital staff details
    const hospitalStaffResult = await poolRef.query(
      'SELECT department FROM hospital_staff WHERE medical_staff_id = $1',
      [staff_id]
    );

    let staffType = 'STAFF';
    let specialization = '';
    let department = '';

    if (doctorResult.rows.length > 0) {
      staffType = 'DOCTOR';
      specialization = doctorResult.rows[0].specialization || '';
    } else if (hospitalStaffResult.rows.length > 0) {
      staffType = 'HOSPITAL_STAFF';
      department = hospitalStaffResult.rows[0].department || '';
    }

    callback(null, {
      id: staff.id,
      user_id: staff.user_id,
      hospital_id: staff.hospital_id || '',
      staff_type: staffType,
      specialization,
      department,
      created_at: staff.created_at ? staff.created_at.toISOString() : '',
      updated_at: staff.updated_at ? staff.updated_at.toISOString() : ''
    });
  } catch (error) {
    console.error('[gRPC GetStaff Error]', error.message);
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

    server.addService(staffProto.staff.StaffService.service, {
      GetStaff: getStaff
    });

    const address = `0.0.0.0:${GRPC_PORT}`;
    server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, port) => {
      if (err) {
        console.error('[gRPC] Bind error:', err.message);
        process.exit(1);
      }
      server.start();
      console.log(`👨‍⚕️ Staff Service gRPC listening on port ${GRPC_PORT}`);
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
