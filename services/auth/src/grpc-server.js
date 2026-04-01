const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const GRPC_PORT = process.env.GRPC_PORT || 50001;

// Load proto file
const protoPath = path.join(__dirname, '../../docs/api-specs/auth-service.proto');
const packageDefinition = protoLoader.loadSync(protoPath, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const authProto = grpc.loadPackageDefinition(packageDefinition);

// ============================================
// gRPC SERVICE IMPLEMENTATION
// ============================================

/**
 * VerifyToken RPC Handler
 * Input: token (string)
 * Output: user_id (string), role (string)
 */
const verifyToken = async (call, callback) => {
  try {
    const { token } = call.request;

    if (!token) {
      const error = new Error('Token is required');
      error.code = grpc.status.INVALID_ARGUMENT;
      return callback(error);
    }

    // Verify JWT token
    const decoded = jwt.verify(token, JWT_SECRET);

    // Return user_id and role
    callback(null, {
      user_id: decoded.userId,
      role: decoded.role
    });
  } catch (error) {
    console.error('[gRPC VerifyToken Error]', error.message);
    const grpcError = new Error('Invalid token');
    grpcError.code = grpc.status.UNAUTHENTICATED;
    callback(grpcError);
  }
};

// ============================================
// START gRPC SERVER
// ============================================

const startGrpcServer = async () => {
  try {
    const server = new grpc.Server();

    // Add AuthService
    server.addService(authProto.auth.AuthService.service, {
      VerifyToken: verifyToken
    });

    // Bind to port
    const address = `0.0.0.0:${GRPC_PORT}`;
    server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, port) => {
      if (err) {
        console.error('[gRPC] Bind error:', err.message);
        process.exit(1);
      }
      
      server.start();
      console.log(`🔐 Auth Service gRPC listening on port ${GRPC_PORT}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', () => {
      console.log('\n[SIGTERM] Shutting down gRPC server...');
      server.tryShutdown(() => {
        console.log('[gRPC] Server shutdown complete');
      });
    });

    process.on('SIGINT', () => {
      console.log('\n[SIGINT] Shutting down gRPC server...');
      server.tryShutdown(() => {
        console.log('[gRPC] Server shutdown complete');
      });
    });

    return server;
  } catch (error) {
    console.error('[gRPC Startup Error]', error.message);
    process.exit(1);
  }
};

module.exports = { startGrpcServer };
