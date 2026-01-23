# Grand Unification: Critical Features Checklist

**Status: Ready for Implementation**  
**Last Updated:** January 23, 2026  
**Estimated Timeline:** 6-8 weeks

---

## Executive Quick Reference

```
BLOCKING ISSUES (Fix Before Launch):
🔴 Risk 1: Data Backups Not Implemented
🔴 Risk 2: No WebSocket Tunneling for Remote Nodes
🔴 Risk 3: Port Allocation Schema Incorrect for Multi-Node
🔴 Risk 4: Inter-Node Communication Not Encrypted

SEVERITY: All 4 are CRITICAL for multi-node deployment
RECOMMENDATION: Tier 1 items must complete before accepting customers
```

---

## CHECKLIST: Risk 1 - Backup Infrastructure

### Schema Changes
- [ ] Create `RemoteNode` model in Prisma
- [ ] Create `Backup` model in Prisma
- [ ] Add `backupSchedule` field to `Server`
- [ ] Add `backupRetention` field to `Server`
- [ ] Add `lastBackupDate` field to `Server`
- [ ] Add `lastBackupStatus` field to `Server`
- [ ] Add `backupS3Path` field to `Server`
- [ ] Update Server schema with `nodeId` reference
- [ ] Run `prisma migrate dev --name add_backup_infrastructure`
- [ ] Run `prisma generate` to regenerate client

### Backend: Control Tower

**Backup Scheduling Service:**
- [ ] Install `bull` and `bull-board` packages
  ```bash
  npm install bull bull-board redis
  ```
- [ ] Create `backend/lib/backupScheduler.js`
  - [ ] Define job: "backup-daily-at-midnight"
  - [ ] Queue handler for each server
  - [ ] Call remote node backup API
  - [ ] Wait for response
  - [ ] Update DB with backup metadata
- [ ] Register scheduler in `backend/server.js`
- [ ] Test: Manual queue trigger

**Backup APIs:**
- [ ] Create `POST /api/backups/:serverId/trigger`
  - [ ] Authentication: JWT required
  - [ ] Authorization: User owns server
  - [ ] Body validation: {}
  - [ ] Calls `backupScheduler.enqueue(serverId)`
  - [ ] Returns: `{ queued: true, backupId: uuid }`
  
- [ ] Create `GET /api/backups/:serverId`
  - [ ] Authentication: JWT required
  - [ ] Query DB for backup history
  - [ ] Return: Array of backups with S3 URLs
  ```json
  {
    "backups": [
      {
        "id": 1,
        "serverId": 123,
        "s3Key": "s3://bucket/server_123/backup_2026-01-23.zip",
        "fileSize": 5242880,
        "createdAt": "2026-01-23T12:00:00Z",
        "status": "completed",
        "expiresAt": "2026-01-30T12:00:00Z"
      }
    ]
  }
  ```

- [ ] Create `POST /api/backups/:backupId/restore`
  - [ ] Authentication: JWT required
  - [ ] Authorization: User owns server
  - [ ] Body: `{ targetServerId }`
  - [ ] Calls remote node restore API
  - [ ] Waits for completion
  - [ ] Returns status

- [ ] Create `GET /api/backups/:backupId/download`
  - [ ] Stream backup from S3 to user
  - [ ] Set Content-Type: application/zip
  - [ ] Set Content-Disposition: attachment

### Remote Node: backup-agent.js

**Setup:**
- [ ] Create `daemon/backup-agent.js`
- [ ] Install dependencies: `aws-sdk`, `archiver`, `crypto`

**Endpoints:**
- [ ] `POST /api/backups/trigger`
  - [ ] Extract serverId from body
  - [ ] Verify x-signature header (HMAC)
  - [ ] Find Docker container for serverId
  - [ ] Zip `/var/lib/lighth/data/server_${id}/`
  - [ ] Compute MD5 of zip
  - [ ] Upload to S3
  - [ ] Return: `{ s3Key, fileSize, md5 }`

- [ ] `POST /api/backups/restore`
  - [ ] Extract serverId + backupId from body
  - [ ] Download backup from S3
  - [ ] Verify MD5 checksum
  - [ ] Extract to `/var/lib/lighth/data/server_${id}/`
  - [ ] Restart Docker container
  - [ ] Return: `{ status: "completed" }`

**AWS S3 Configuration:**
- [ ] Create S3 bucket: `lighth-backups-{region}`
- [ ] Enable versioning on bucket
- [ ] Set lifecycle policy: Delete backups after retention period
- [ ] Create IAM role for nodes
  - [ ] Policy: `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`
  - [ ] Resource: `arn:aws:s3:::lighth-backups-*/*`

### Frontend: Backup Management UI

- [ ] Create `src/components/BackupManager.jsx`
  - [ ] Show backup history table
  - [ ] Button: "Backup Now"
  - [ ] Button: "Restore from Backup" (dropdown)
  - [ ] Show backup status: pending/completed/failed
  - [ ] Show file size
  - [ ] Show creation date

- [ ] Add to ServerManager layout
  - [ ] Tab: "Backups"
  - [ ] Display backup manager

### Testing

- [ ] Unit test: `backupScheduler.js`
- [ ] Unit test: `backup-agent.js` endpoints
- [ ] Integration test: Create server → Trigger backup → Verify S3
- [ ] Integration test: Restore backup → Verify files
- [ ] Load test: 100 concurrent backups

---

## CHECKLIST: Risk 2 - WebSocket Tunneling

### Schema Changes

- [ ] Add `nodeId` to Server model (if not done for Risk 1)
- [ ] Add `containerId` to Server model
- [ ] Add `containerName` to Server model
- [ ] Add `wsPort` to RemoteNode model (default: 3003)
- [ ] Add `wsHealthCheck` to RemoteNode model

### Backend: Control Tower - Socket.js

**WebSocket Proxy:**
- [ ] Create `backend/lib/socketProxy.js`
  - [ ] Connect to remote node: `https://node.ip:8443`
  - [ ] Forward events: `console-input` → remote
  - [ ] Relay events: `console-output` ← remote
  - [ ] Handle errors gracefully

**Updated socket.js:**
- [ ] Modify connection handler to detect node
  ```javascript
  io.on('connection', (socket) => {
    const server = DB.find(serverId);
    
    if (server.nodeId === LOCAL_NODE_ID) {
      // Local: Use docker.logs()
    } else {
      // Remote: Use socketProxy
      const proxy = new SocketProxy(server.node);
      proxy.connect();
    }
  });
  ```

- [ ] Add room isolation
  ```javascript
  socket.join(`server_${serverId}`);
  io.to(`server_${serverId}`).emit('console-output', data);
  ```

- [ ] Add heartbeat monitoring
  - [ ] Every 5 seconds: Check connection alive
  - [ ] If dead: Emit `connection-lost`
  - [ ] If recovered: Emit `connection-restored`

- [ ] Add automatic reconnection
  - [ ] Max 3 reconnection attempts
  - [ ] Exponential backoff: 1s, 2s, 4s
  - [ ] Show error after 3 failures

### Remote Node: daemon.js - WebSocket Listener

**Setup:**
- [ ] Create/Update `daemon/daemon.js`
- [ ] Use `socket.io` package
- [ ] Listen on HTTPS port 8443

**Endpoints:**
- [ ] `io.on('console-stream')`
  - [ ] Authenticate: Verify JWT token
  - [ ] Authorize: Verify request signature
  - [ ] Extract: serverId from query
  - [ ] Get Docker container for serverId
  - [ ] Attach to container logs
  - [ ] Emit: `console-output` events back to Control Tower

- [ ] `io.on('console-input')`
  - [ ] Extract: input command
  - [ ] Send to container STDIN
  - [ ] Log to audit trail

### Frontend Updates

**ServerConsole.jsx:**
- [ ] Use main panel socket URL: `https://panel.lighth.io:3002`
- [ ] Auto-reconnect on disconnect
- [ ] Show connection status indicator
- [ ] Buffer missed output (store 100 lines)

**ServerStats.jsx:**
- [ ] Stats also tunnel through main panel
- [ ] Same connection + room isolation

### Testing

- [ ] Unit test: `socketProxy.js` connection
- [ ] Integration test: Console output through proxy
- [ ] Integration test: Console input through proxy
- [ ] Load test: 100 concurrent console connections
- [ ] Network failure test: Simulate node disconnect
- [ ] Reconnection test: Verify auto-reconnect works

---

## CHECKLIST: Risk 3 - Port Allocation Fix

### Schema Changes

- [ ] Remove `@unique` from `port` field
- [ ] Add `@@unique([nodeId, port])` constraint
- [ ] Create Prisma migration
  ```bash
  prisma migrate dev --name fix_port_uniqueness
  ```

### Database Migration

- [ ] Create migration file to add `nodeId` to existing servers
  ```sql
  UPDATE servers SET node_id = 1 WHERE node_id IS NULL;
  ALTER TABLE servers ADD CONSTRAINT servers_node_port_unique UNIQUE (node_id, port);
  ```

### Backend Updates

**backend/lib/provisioning.js:**
- [ ] Update `allocateServerPort(userId, nodeId)` function
  ```javascript
  const allocateServerPort = async (userId, nodeId) => {
    const usedServers = await prisma.server.findMany({
      where: {
        port: { gte: 25565, lte: 26000 },
        nodeId: nodeId  // ← ADD THIS
      }
    });
  };
  ```

**backend/src/controllers/serverController.js:**
- [ ] Update `createServer` to pass nodeId
  ```javascript
  const nodeId = req.body.nodeId || 1; // Default to local node
  const provisioningData = await provisionServer(server.id, userId, nodeId);
  ```

### API Changes

- [ ] Update `POST /api/servers` endpoint
  - [ ] Accept optional `nodeId` in request body
  - [ ] Default to local node if not specified
  - [ ] Validate nodeId exists in RemoteNode table

- [ ] Update `GET /api/servers/:id` endpoint
  - [ ] Return `nodeId` in response

### Testing

- [ ] Verify port 25565 can be used on Node A and Node B
- [ ] Verify unique constraint prevents (nodeId=1, port=25565) duplicate
- [ ] Verify allocation prefers lower ports first
- [ ] Test port exhaustion scenario (436 servers per node)

---

## CHECKLIST: Risk 4 - Security & Encryption

### Phase 1: HTTPS/TLS (Week 1)

**Certificate Generation:**
- [ ] Generate self-signed certificates OR use Let's Encrypt
  ```bash
  openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes
  ```
- [ ] Copy to each remote node: `/etc/ssl/private/`
- [ ] Set permissions: `chmod 600 key.pem cert.pem`

**Remote Node daemon.js:**
- [ ] Update to use HTTPS
  ```javascript
  const https = require('https');
  const fs = require('fs');
  
  const options = {
    key: fs.readFileSync('/etc/ssl/private/key.pem'),
    cert: fs.readFileSync('/etc/ssl/private/cert.pem')
  };
  
  const server = https.createServer(options, app);
  ```
- [ ] Listen on port 8443

**Control Tower Communication:**
- [ ] Update all node requests to use HTTPS
  - [ ] Backup API calls
  - [ ] WebSocket proxy connections
  - [ ] Health check endpoints
- [ ] Handle self-signed certificates (if applicable)
  - [ ] Set `NODE_TLS_REJECT_UNAUTHORIZED=0` (dev only)
  - [ ] Implement certificate pinning (prod)

### Phase 2: HMAC-SHA256 Signatures (Week 2)

**Control Tower Signing Middleware:**
- [ ] Create `backend/middleware/signRequest.js`
  ```javascript
  function signRequest(payload, secret) {
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(JSON.stringify(payload));
    return hmac.digest('hex');
  }
  ```

**Remote Node Verification Middleware:**
- [ ] Create `daemon/middleware/verifySignature.js`
  ```javascript
  function verifySignature(req, secret) {
    const signature = req.headers['x-signature'];
    const expected = signRequest(req.body, secret);
    return signature === expected;
  }
  ```

**Request Header Format:**
- [ ] Add to all inter-node requests:
  ```
  Authorization: Bearer <control-tower-jwt>
  X-Signature: <hmac-sha256-hex>
  X-Timestamp: <unix-timestamp-ms>
  X-Request-Id: <uuid>
  ```

**Timestamp Validation:**
- [ ] Reject if `now() - X-Timestamp > 5 minutes`
- [ ] Prevents replay attacks

**Request Deduplication:**
- [ ] Store request-id in Redis for 1 hour
- [ ] Reject duplicates with 409 Conflict

### Phase 3: Secret Management (Week 2)

**Secret Storage:**
- [ ] Move secrets from `.env` to AWS Secrets Manager
  - [ ] Secret name: `lighth/node-secret-key`
  - [ ] Rotation: Every 90 days
  
- [ ] Update daemon.js to fetch secret
  ```javascript
  const aws = require('aws-sdk');
  const secretsManager = new aws.SecretsManager();
  
  const secret = await secretsManager.getSecretValue({
    SecretId: 'lighth/node-secret-key'
  }).promise();
  ```

**Secret Rotation:**
- [ ] Create `POST /api/admin/nodes/:nodeId/rotate-secret` endpoint
  - [ ] Generate new secret
  - [ ] Keep old secret active for 24 hours
  - [ ] Accept both old and new during window
  - [ ] Push new secret to node
  - [ ] Verify node activated new secret
  - [ ] Log rotation event

### Phase 4: Audit Logging (Week 3)

**Request Logging Middleware:**
- [ ] Create `daemon/middleware/auditLog.js`
  ```javascript
  function logRequest(req, res, next) {
    const log = {
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'],
      action: req.path,
      method: req.method,
      status: res.statusCode,
      signatureValid: req.signatureValid,
      userId: req.user?.id,
      result: res.statusCode < 400 ? 'success' : 'failed'
    };
    
    DB.auditLogs.insert(log);
  }
  ```

**Audit Log Schema:**
- [ ] Create `AuditLog` Prisma model
  ```prisma
  model AuditLog {
    id          Int @id @default(autoincrement())
    nodeId      Int
    node        RemoteNode @relation(fields: [nodeId], references: [id])
    
    timestamp   DateTime @default(now())
    requestId   String
    action      String    // "create-server", "delete-server", etc.
    method      String    // "POST", "DELETE", etc.
    status      Int       // 200, 403, 500, etc.
    result      String    // "success", "failed"
    
    @@index([nodeId])
    @@index([timestamp])
  }
  ```

**Audit Dashboard:**
- [ ] Create `src/components/AuditLog.jsx`
  - [ ] Filter by: node, action, timestamp range
  - [ ] Show: 100 most recent events
  - [ ] Show: Success/failure rate
  - [ ] Export: CSV for compliance

### Phase 5: Rate Limiting (Week 3)

**Rate Limit Middleware:**
- [ ] Install `redis` package
- [ ] Create `daemon/middleware/rateLimit.js`
  ```javascript
  const redis = require('redis');
  const client = redis.createClient();
  
  function rateLimit(action, maxPerMinute) {
    return (req, res, next) => {
      const key = `ratelimit:${req.user?.id}:${action}`;
      const current = client.incr(key);
      
      if (current === 1) {
        client.expire(key, 60); // 1 minute window
      }
      
      if (current > maxPerMinute) {
        return res.status(429).json({ message: 'Too many requests' });
      }
      
      next();
    };
  }
  ```

**Rate Limits:**
- [ ] `POST /api/servers` (create): 10/hour per user
- [ ] `POST /api/backups/trigger`: 50/day per server
- [ ] `POST /api/servers/:id/power`: 20/hour per server
- [ ] All endpoints: 100/minute per IP

### Phase 6: Certificate Pinning (Week 4)

**Certificate Pinning:**
- [ ] Store certificate fingerprints in DB
  ```prisma
  model RemoteNode {
    // ... existing fields ...
    certificateFingerprint String
  }
  ```

- [ ] Verify on each connection
  ```javascript
  const https = require('https');
  const crypto = require('crypto');
  
  function verifyCertificate(cert, expectedFingerprint) {
    const fingerprint = crypto
      .createHash('sha256')
      .update(cert)
      .digest('hex');
    
    if (fingerprint !== expectedFingerprint) {
      throw new Error('Certificate pinning verification failed');
    }
  }
  ```

### Testing

- [ ] HTTPS certificate validation
- [ ] HMAC signature verification (valid + invalid)
- [ ] Timestamp validation (expired + future)
- [ ] Request deduplication (replay detection)
- [ ] Rate limiting (exceed limit + within limit)
- [ ] Secret rotation workflow
- [ ] Certificate pinning verification
- [ ] Audit log completeness

---

## Implementation Timeline

### Week 1-2: Security Foundation
- [ ] Generate SSL certificates
- [ ] Implement HTTPS on all nodes
- [ ] Implement HMAC-SHA256 signatures
- [ ] Implement timestamp + request-id validation

### Week 3-4: Distributed Architecture
- [ ] Implement backup infrastructure
- [ ] Implement WebSocket tunneling
- [ ] Fix port allocation schema
- [ ] Test all multi-node operations

### Week 5-6: Hardening
- [ ] Implement audit logging
- [ ] Implement rate limiting
- [ ] Implement secret rotation
- [ ] Implement certificate pinning

### Week 7-8: Testing & Rollout
- [ ] Security penetration testing
- [ ] Load testing (1000 concurrent ops)
- [ ] Disaster recovery testing
- [ ] Customer documentation
- [ ] Soft launch to beta customers

---

## Validation Checklist

Before marking an item complete:

- [ ] Code written and reviewed
- [ ] Unit tests passing (>80% coverage)
- [ ] Integration tests passing
- [ ] No console errors or warnings
- [ ] Tested in staging environment
- [ ] Security review completed
- [ ] Documentation updated

---

## Success Criteria

Your distributed system is production-ready when:

✅ All Tier 1 items complete  
✅ All Tier 2 items complete  
✅ Security audit passed  
✅ Load test successful (1000 concurrent)  
✅ Disaster recovery test successful  
✅ Customer documentation complete  
✅ Beta customers report no critical issues  

---

**Next Step:** Review this checklist with your team and begin Week 1 tasks.
