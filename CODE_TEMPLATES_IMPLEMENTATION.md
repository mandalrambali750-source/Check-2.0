# Code Templates: Quick Implementation Guide

This document provides copy-paste ready code templates to implement the critical fixes.

---

## TEMPLATE 1: RemoteNode + Backup Schema Addition

**File:** `backend/prisma/schema.prisma`

Add this to your existing schema:

```prisma
// Remote Node Model
model RemoteNode {
  id                  Int     @id @default(autoincrement())
  hostname            String  @unique
  ipAddress           String  @unique
  apiPort             Int     @default(8080)
  secretKey           String  // HMAC secret for inter-node auth
  region              String  // "us-east", "eu-west", "ap-southeast"
  isActive            Boolean @default(true)
  wsPort              Int     @default(3003)
  certificateFingerprint String?
  wsHealthCheck       DateTime?
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt
  
  servers             Server[]
  backups             Backup[]
  agentLogs           AgentLog[]
  
  @@map("remote_nodes")
}

// Update Server Model - Add nodeId + backup fields
model Server {
  // ... existing fields ...
  
  // Multi-node support
  nodeId              Int?
  node                RemoteNode? @relation(fields: [nodeId], references: [id], onDelete: SetNull)
  containerId         String?
  containerName       String?
  
  // Backup support
  backupSchedule      String  @default("daily")
  backupRetention     Int     @default(7)
  lastBackupDate      DateTime?
  lastBackupStatus    String  @default("pending")
  backupS3Path        String?
  
  backups             Backup[]
  
  // Fix port uniqueness: (nodeId, port) instead of just port
  @@unique([nodeId, port])
  @@map("servers")
}

// Backup Model
model Backup {
  id                  Int     @id @default(autoincrement())
  serverId            Int
  server              Server  @relation(fields: [serverId], references: [id], onDelete: Cascade)
  
  nodeId              Int
  node                RemoteNode @relation(fields: [nodeId], references: [id])
  
  s3Key               String  // s3://bucket/server_123/backup_2026-01-23.zip
  fileSize            Int     // Bytes
  status              String  @default("completed")
  checksumMd5         String?
  
  createdAt           DateTime @default(now())
  expiresAt           DateTime // Auto-delete old backups
  
  @@index([serverId])
  @@index([nodeId])
  @@map("backups")
}

// Agent Logs
model AgentLog {
  id                  Int     @id @default(autoincrement())
  nodeId              Int
  node                RemoteNode @relation(fields: [nodeId], references: [id], onDelete: Cascade)
  
  message             String
  level               String  // "info", "warn", "error"
  timestamp           DateTime @default(now())
  
  @@index([nodeId])
  @@map("agent_logs")
}

// Audit Logs
model AuditLog {
  id                  Int     @id @default(autoincrement())
  nodeId              Int?
  action              String
  method              String
  status              Int
  result              String
  requestId           String
  userId              Int?
  
  timestamp           DateTime @default(now())
  
  @@index([nodeId])
  @@index([timestamp])
  @@map("audit_logs")
}
```

**Run Migration:**
```bash
npx prisma migrate dev --name add_multinode_backup_infrastructure
npx prisma generate
```

---

## TEMPLATE 2: HTTPS Daemon Setup (Remote Node)

**File:** `daemon/daemon.js` (Update existing)

```javascript
/**
 * Remote Node Daemon - HTTPS + WebSocket
 * Runs on port 8443 (HTTPS) for secure inter-node communication
 */

require('dotenv').config();
const https = require('https');
const express = require('express');
const fs = require('fs');
const socketIo = require('socket.io');
const crypto = require('crypto');
const Docker = require('dockerode');

const app = express();
const nodeSecret = process.env.NODE_SECRET_KEY;
const nodeId = process.env.NODE_ID || 1;

const docker = new Docker({
  socketPath: process.env.DOCKER_SOCKET || '/var/run/docker.sock'
});

// Middleware
app.use(express.json());

// ============================================================================
// REQUEST SIGNING VERIFICATION
// ============================================================================

function verifySignature(req) {
  const signature = req.headers['x-signature'];
  const timestamp = req.headers['x-timestamp'];
  const requestId = req.headers['x-request-id'];
  
  // Reject old requests (older than 5 minutes)
  if (Math.abs(Date.now() - parseInt(timestamp)) > 5 * 60 * 1000) {
    return false; // Request too old
  }
  
  // Regenerate signature
  const payload = JSON.stringify(req.body);
  const hmac = crypto.createHmac('sha256', nodeSecret);
  hmac.update(payload);
  const expectedSignature = hmac.digest('hex');
  
  return signature === expectedSignature;
}

// Middleware: Verify signature on all API requests
app.use('/api/', (req, res, next) => {
  if (!verifySignature(req)) {
    return res.status(403).json({ error: 'Invalid signature or expired request' });
  }
  next();
});

// ============================================================================
// BACKUP ENDPOINTS
// ============================================================================

app.post('/api/backups/trigger', async (req, res) => {
  try {
    const { serverId } = req.body;
    
    // Find container for this server
    const container = docker.getContainer(`server_${serverId}`);
    
    // Create zip backup
    const backupPath = `/tmp/backup_${serverId}_${Date.now()}.zip`;
    const exec = await container.exec({
      Cmd: ['bash', '-c', `cd /data && zip -r ${backupPath} world/`],
      AttachStdout: true,
      AttachStderr: true
    });
    
    const stream = await exec.start({ Detach: false });
    
    // Wait for zip to complete
    await new Promise((resolve, reject) => {
      stream.on('end', resolve);
      stream.on('error', reject);
    });
    
    // Compute MD5
    const fileBuffer = fs.readFileSync(backupPath);
    const md5 = crypto.createHash('md5').update(fileBuffer).digest('hex');
    
    // Upload to S3 (stub - implement with AWS SDK)
    const s3Key = `s3://lighth-backups/server_${serverId}/backup_${Date.now()}.zip`;
    
    res.json({
      success: true,
      s3Key,
      fileSize: fileBuffer.length,
      md5,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('[Backup Error]', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/backups/restore', async (req, res) => {
  try {
    const { serverId, backupId } = req.body;
    
    // Download from S3 (stub - implement with AWS SDK)
    // Extract to /var/lib/lighth/data/server_${serverId}/
    // Restart container
    
    const container = docker.getContainer(`server_${serverId}`);
    await container.restart();
    
    res.json({
      success: true,
      message: 'Backup restored',
      serverId
    });
  } catch (error) {
    console.error('[Restore Error]', error);
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// HEALTH CHECK
// ============================================================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    nodeId,
    timestamp: new Date().toISOString()
  });
});

// ============================================================================
// HTTPS SERVER SETUP
// ============================================================================

const options = {
  key: fs.readFileSync(process.env.TLS_KEY_PATH || '/etc/ssl/private/key.pem'),
  cert: fs.readFileSync(process.env.TLS_CERT_PATH || '/etc/ssl/private/cert.pem')
};

const httpsServer = https.createServer(options, app);

// Initialize WebSocket on same HTTPS server
const io = socketIo(httpsServer, {
  cors: {
    origin: process.env.CONTROL_TOWER_URL || 'https://panel.lighth.io',
    credentials: true
  }
});

io.on('connection', (socket) => {
  console.log(`[WebSocket] Client connected: ${socket.id}`);
  
  socket.on('console-stream', async (data) => {
    const { serverId } = data;
    
    try {
      const container = docker.getContainer(`server_${serverId}`);
      const stream = await container.logs({
        stdout: true,
        stderr: true,
        follow: true
      });
      
      stream.on('data', (chunk) => {
        socket.emit('console-output', chunk.toString());
      });
      
      socket.on('disconnect', () => {
        stream.destroy();
      });
    } catch (error) {
      socket.emit('error', error.message);
    }
  });
});

// ============================================================================
// START SERVER
// ============================================================================

const PORT = process.env.HTTPS_PORT || 8443;

httpsServer.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🔒 Remote Node Daemon running`);
  console.log(`📡 HTTPS Server: https://0.0.0.0:${PORT}`);
  console.log(`🔌 WebSocket: wss://0.0.0.0:${PORT}`);
  console.log(`🆔 Node ID: ${nodeId}\n`);
});

module.exports = app;
```

---

## TEMPLATE 3: Request Signing on Control Tower

**File:** `backend/lib/nodeRequest.js` (New file)

```javascript
/**
 * Secure inter-node request helper
 * Handles HTTPS + HMAC signature for all remote node communication
 */

const https = require('https');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

class NodeRequest {
  constructor(nodeSecret) {
    this.nodeSecret = nodeSecret;
  }
  
  /**
   * Create HMAC-SHA256 signature for payload
   */
  signPayload(payload) {
    const hmac = crypto.createHmac('sha256', this.nodeSecret);
    hmac.update(JSON.stringify(payload));
    return hmac.digest('hex');
  }
  
  /**
   * Send POST request to remote node with signature
   * 
   * @param {string} nodeUrl - https://node-b.germany.com:8443
   * @param {string} path - /api/backups/trigger
   * @param {object} payload - Request body
   * @returns {Promise<object>}
   */
  async post(nodeUrl, path, payload) {
    return new Promise((resolve, reject) => {
      const signature = this.signPayload(payload);
      const timestamp = Date.now();
      const requestId = uuidv4();
      
      const options = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Signature': signature,
          'X-Timestamp': timestamp,
          'X-Request-Id': requestId
        }
      };
      
      const url = new URL(nodeUrl + path);
      
      const req = https.request(url, options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            resolve({
              status: res.statusCode,
              data: parsed
            });
          } catch (e) {
            reject(e);
          }
        });
      });
      
      req.on('error', reject);
      req.write(JSON.stringify(payload));
      req.end();
    });
  }
}

module.exports = NodeRequest;
```

**Usage:**
```javascript
const NodeRequest = require('./lib/nodeRequest');

// Get secret from remote node
const node = await prisma.remoteNode.findUnique({ where: { id: 1 } });
const nodeReq = new NodeRequest(node.secretKey);

// Trigger backup on remote node
const response = await nodeReq.post(
  `https://${node.ipAddress}:8443`,
  '/api/backups/trigger',
  { serverId: 123 }
);

console.log(response); // { status: 200, data: { s3Key, fileSize, md5 } }
```

---

## TEMPLATE 4: Backup Scheduler (Bull Queue)

**File:** `backend/lib/backupScheduler.js` (New file)

```javascript
/**
 * Backup Scheduler - Runs daily backups for all servers
 * Uses Bull queue for reliable job processing
 */

const Queue = require('bull');
const { PrismaClient } = require('@prisma/client');
const NodeRequest = require('./nodeRequest');

const prisma = new PrismaClient();
const backupQueue = new Queue('backups', process.env.REDIS_URL || 'redis://localhost:6379');

// ============================================================================
// QUEUE PROCESSOR
// ============================================================================

backupQueue.process(async (job) => {
  const { serverId, nodeId } = job.data;
  
  try {
    // Get server and node info
    const server = await prisma.server.findUnique({ where: { id: serverId } });
    const node = await prisma.remoteNode.findUnique({ where: { id: nodeId } });
    
    if (!server || !node) {
      throw new Error('Server or node not found');
    }
    
    // Send backup request to remote node
    const nodeReq = new NodeRequest(node.secretKey);
    const response = await nodeReq.post(
      `https://${node.ipAddress}:8443`,
      '/api/backups/trigger',
      { serverId }
    );
    
    if (response.status !== 200) {
      throw new Error(`Backup failed with status ${response.status}`);
    }
    
    // Store backup metadata in DB
    const backup = await prisma.backup.create({
      data: {
        serverId,
        nodeId,
        s3Key: response.data.s3Key,
        fileSize: response.data.fileSize,
        checksumMd5: response.data.md5,
        status: 'completed',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
      }
    });
    
    // Update server's last backup date
    await prisma.server.update({
      where: { id: serverId },
      data: {
        lastBackupDate: new Date(),
        lastBackupStatus: 'completed'
      }
    });
    
    console.log(`[Backup Success] Server ${serverId}: ${response.data.s3Key}`);
    return backup;
    
  } catch (error) {
    console.error(`[Backup Failed] Server ${serverId}:`, error.message);
    
    // Mark backup as failed
    await prisma.server.update({
      where: { id: serverId },
      data: { lastBackupStatus: 'failed' }
    });
    
    throw error;
  }
});

// ============================================================================
// SCHEDULE DAILY BACKUPS
// ============================================================================

async function scheduleBackups() {
  // Schedule at 2 AM UTC daily
  backupQueue.add(
    { triggerDaily: true },
    { repeat: { cron: '0 2 * * *' } }
  );
  
  console.log('[Backup Scheduler] Daily backup scheduled for 2 AM UTC');
}

// ============================================================================
// TRIGGER BACKUP MANUALLY
// ============================================================================

async function triggerBackup(serverId) {
  const server = await prisma.server.findUnique({
    where: { id: serverId },
    include: { node: true }
  });
  
  if (!server) throw new Error('Server not found');
  
  const nodeId = server.nodeId || 1; // Default to local node
  
  const job = await backupQueue.add(
    { serverId, nodeId },
    { attempts: 3, backoff: 'exponential' }
  );
  
  return { jobId: job.id, queued: true };
}

// ============================================================================
// PROCESS QUEUED BACKUPS (run on startup)
// ============================================================================

async function processQueuedBackups() {
  const allServers = await prisma.server.findMany({
    where: {
      backupSchedule: { not: 'never' },
      status: 'online'
    }
  });
  
  for (const server of allServers) {
    await backupQueue.add(
      { serverId: server.id, nodeId: server.nodeId || 1 },
      { attempts: 3 }
    );
  }
  
  console.log(`[Backup Scheduler] Queued ${allServers.length} backups`);
}

module.exports = {
  backupQueue,
  scheduleBackups,
  triggerBackup,
  processQueuedBackups
};
```

---

## TEMPLATE 5: Updated Socket.js with Node Detection

**File:** `backend/lib/socket.js` (Update connection handler)

```javascript
// In the connection handler, replace existing console streaming logic with:

io.on('connection', (socket) => {
  const serverId = socket.handshake.query.serverId;
  const userId = socket.user.id;
  let dockerStream = null;
  let remoteSocket = null;

  (async () => {
    try {
      // Verify server ownership
      const server = await prisma.server.findFirst({
        where: { id: parseInt(serverId), userId },
        include: { node: true }
      });

      if (!server) {
        socket.emit('console-error', 'Server not found or access denied');
        socket.disconnect();
        return;
      }

      // ✅ NEW: Check if server is on remote node
      if (server.nodeId && server.nodeId !== 1) {
        // REMOTE NODE - Connect via tunnel
        console.log(`[Console] Server ${serverId} on remote node ${server.nodeId}`);
        
        const NodeRequest = require('./nodeRequest');
        const nodeReq = new NodeRequest(server.node.secretKey);
        
        // Establish tunnel to remote node
        remoteSocket = new (require('socket.io-client'))
          (`wss://${server.node.ipAddress}:${server.node.wsPort}`);
        
        remoteSocket.on('console-output', (data) => {
          socket.emit('console-output', data);
        });
        
        remoteSocket.on('connect', () => {
          console.log(`[Console] ✅ Tunnel established to node ${server.nodeId}`);
          socket.emit('console-output', '🟢 Connected to remote console\r\n');
        });
        
        remoteSocket.on('disconnect', () => {
          socket.emit('console-output', '🔴 Remote console disconnected\r\n');
        });
        
      } else {
        // LOCAL NODE - Direct Docker access (existing code)
        console.log(`[Console] Server ${serverId} on local node`);
        
        const containerName = `server_${server.uuid}`;
        const container = docker.getContainer(containerName);
        
        // ... rest of existing Docker streaming code ...
      }
      
    } catch (error) {
      console.error('[Console Error]', error);
      socket.emit('console-error', error.message);
    }
  })();
  
  // Cleanup on disconnect
  return () => {
    if (remoteSocket) remoteSocket.disconnect();
    if (dockerStream) dockerStream.destroy();
  };
});
```

---

## TEMPLATE 6: API Endpoint - Trigger Backup

**File:** `backend/src/routes/serverRoutes.js` (Add endpoint)

```javascript
/**
 * POST /api/servers/:id/backups/trigger
 * Manually trigger a backup for a server
 */
router.post('/:id/backups/trigger', async (req, res) => {
  try {
    const userId = req.user.id;
    const serverId = parseInt(req.params.id);
    
    // Verify user owns this server
    const server = await prisma.server.findFirst({
      where: { id: serverId, userId }
    });
    
    if (!server) {
      return res.status(404).json({ error: 'Server not found' });
    }
    
    // Trigger backup via scheduler
    const { triggerBackup } = require('../../lib/backupScheduler');
    const result = await triggerBackup(serverId);
    
    res.json({
      message: 'Backup triggered',
      jobId: result.jobId,
      queued: true
    });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/servers/:id/backups
 * Get backup history for a server
 */
router.get('/:id/backups', async (req, res) => {
  try {
    const userId = req.user.id;
    const serverId = parseInt(req.params.id);
    
    const server = await prisma.server.findFirst({
      where: { id: serverId, userId }
    });
    
    if (!server) {
      return res.status(404).json({ error: 'Server not found' });
    }
    
    const backups = await prisma.backup.findMany({
      where: { serverId },
      orderBy: { createdAt: 'desc' },
      take: 50
    });
    
    res.json({ backups });
    
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

---

## How to Use These Templates

1. **Copy schema** → Update your `schema.prisma`
2. **Run migration** → `npx prisma migrate dev`
3. **Copy daemon.js** → Deploy to remote nodes
4. **Copy nodeRequest.js** → Save in `backend/lib/`
5. **Copy backupScheduler.js** → Save in `backend/lib/`
6. **Update socket.js** → Replace connection handler
7. **Add API endpoints** → Update serverRoutes.js
8. **Test each component** → Start with backups, then WebSocket tunnel

---

## Next Steps

1. Review these templates with your team
2. Customize for your environment (S3 bucket names, SSL paths, etc.)
3. Test in staging environment first
4. Deploy incrementally (backups first, then tunneling)
5. Monitor logs for errors

See [DISTRIBUTED_SYSTEM_CHECKLIST.md](DISTRIBUTED_SYSTEM_CHECKLIST.md) for detailed testing steps.
