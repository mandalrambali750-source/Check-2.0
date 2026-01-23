# Grand Unification: Visual Reference Guide

**Quick Lookup for the 4 Critical Risks**

---

## Risk 1: Backups (Data Loss Prevention)

### The Problem:
```
Server on Node B (Germany)
│
├─ World data: 50GB
├─ Backup location: ???
└─ Current plan: None → DATA LOST ON FAILURE
```

### The Solution:
```
┌────────────┐
│ Node B     │
│ ├─ World   │ ─(daily)-→ ┌──────────────┐
│ ├─ Backup  │            │ S3 Backups   │
│ └─ Agent   │            │ ├─ 2026-01-20│
└────────────┘            │ ├─ 2026-01-21│
                          │ └─ 2026-01-23│
                          └──────────────┘
```

### Implementation Order:
1. ✅ Add RemoteNode + Backup models to Prisma
2. ✅ Create backup-agent.js on remote nodes
3. ✅ Implement S3 upload logic
4. ✅ Create backup scheduler (Bull queue)
5. ✅ Add backup API endpoints
6. ✅ Create UI for backup management

### Testing Checklist:
- [ ] Can trigger backup manually
- [ ] Backup appears in S3
- [ ] MD5 checksum validates
- [ ] Can restore from backup
- [ ] Automated daily backups work
- [ ] Old backups deleted per retention policy

---

## Risk 2: WebSocket Tunneling (Console Access)

### The Problem:
```
Browser (USA)
│
└─ Tries to connect to console
   │
   └─ Main Panel (USA)
      │
      └─ Cannot reach Node B (Germany)
         │
         └─ CONSOLE FROZEN ❌
```

### The Solution:
```
Browser (USA)
│ (HTTPS)
├─ WebSocket to Main Panel (USA)
│  │
│  └─ Proxy tunnel to Node B (Germany)
│     │
│     └─ Docker container
│        │
│        └─ Console output streamed back
```

### Implementation Order:
1. ✅ Add nodeId + containerId to Server schema
2. ✅ Detect which node server is on in socket.js
3. ✅ Create socketProxy.js for tunneling
4. ✅ Update daemon.js to accept WebSocket streams
5. ✅ Implement room isolation (@join/emit)
6. ✅ Add heartbeat monitoring

### Testing Checklist:
- [ ] Console works for local server
- [ ] Console works for remote server
- [ ] Output appears in real-time
- [ ] Input commands execute on remote
- [ ] Auto-reconnect on disconnect
- [ ] 100 concurrent consoles tested

---

## Risk 3: Port Allocation (Namespace Collision)

### The Problem:
```
Node A (USA):                  Node B (EU):
├─ Port 25565 → Server #1     ├─ Port 25565 → Server #401
├─ Port 25566 → Server #2     ├─ Port 25566 → Server #402
└─ ...400 servers             └─ ...400 servers

Current DB check:
  "Is port 25565 available?"
  
  ❌ NO (Server #1 on Node A)
  
  But it's actually AVAILABLE on Node B!
  → WASTED PORT
```

### The Solution:
```
Database Constraint:
  @unique([nodeId, port])
  
Query:
  "Is (nodeId=2, port=25565) available?"
  
  ✅ YES
  
Result: Efficient port allocation per node
```

### Schema Change:
```prisma
// BEFORE (WRONG):
model Server {
  port Int @unique  // Global uniqueness
}

// AFTER (CORRECT):
model Server {
  nodeId Int
  port   Int
  
  @@unique([nodeId, port])  // Per-node uniqueness
}
```

### Implementation Order:
1. ✅ Add nodeId foreign key to Server
2. ✅ Change port constraint to @@unique([nodeId, port])
3. ✅ Update allocateServerPort(nodeId) function
4. ✅ Run Prisma migration
5. ✅ Update API endpoints to include nodeId

### Testing Checklist:
- [ ] Can allocate port 25565 on both nodes
- [ ] Cannot allocate same port twice on same node
- [ ] allocateServerPort() considers nodeId
- [ ] Schema constraint prevents duplicates
- [ ] Migration completed without data loss

---

## Risk 4: Security (MITM & Replay Attacks)

### The Problem:
```
Browser (USA) ───(PLAIN HTTP)──→ Main Panel (USA)
                                   │
                                   ├─ x-node-secret: your-key-123
                                   │
                                   ───(PLAIN HTTP)──→ Attacker sees secret ❌
                                                     
                                   ───(PLAIN HTTP)──→ Node B (Germany)
```

### Attack Scenarios:
```
1. PACKET SNIFFING (MITM):
   Attacker intercepts HTTP request
   └─ Reads x-node-secret: your-key-123
      └─ Now can impersonate Control Tower
         └─ Can create/delete servers

2. REPLAY ATTACK:
   Attacker captures: DELETE /server/123
   Attacker sends same request 1000 times
   └─ Server keeps deleting (already deleted)
      └─ DoS possible (if same request runs multiple times)

3. PRIVILEGE ESCALATION:
   Attacker finds secret in git history
   └─ Full access to all nodes
      └─ Can delete everything
```

### The Solution:
```
┌─────────────────────────────────────────┐
│ LAYER 1: Transport Encryption (TLS)     │
│ Browser ═══(HTTPS)═══ Main Panel ═══(HTTPS)═══ Node │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│ LAYER 2: Request Signing (HMAC)         │
│ Signature = HMAC-SHA256(payload, secret)│
│ Include in header: X-Signature          │
│ Node verifies before executing          │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│ LAYER 3: Timestamp Validation           │
│ Include: X-Timestamp (current time)     │
│ Reject if >5 minutes old                │
│ Prevents replay attacks                 │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│ LAYER 4: Request Deduplication          │
│ Include: X-Request-Id (UUID)            │
│ Store in Redis for 1 hour               │
│ Reject duplicates (409 Conflict)        │
└─────────────────────────────────────────┘

┌─────────────────────────────────────────┐
│ LAYER 5: Secret Rotation                │
│ Rotate every 90 days                    │
│ Store in AWS Secrets Manager            │
│ Keep 2 keys active during rotation      │
└─────────────────────────────────────────┘

Result: 5-layer defense-in-depth ✅
```

### Implementation Order:
1. ✅ Generate SSL certificates (HTTPS)
2. ✅ Update daemon.js for TLS port 8443
3. ✅ Create HMAC signing middleware
4. ✅ Add timestamp validation
5. ✅ Add request deduplication (Redis)
6. ✅ Move secrets to AWS Secrets Manager
7. ✅ Create secret rotation API
8. ✅ Add audit logging

### Request Format (After Fixes):
```javascript
POST https://node-b.germany.com:8443/api/servers
Authorization: Bearer <JWT>
X-Signature: 8a7f3c9e2d1b4a6f5c8e9d2a7b4c1e3f
X-Timestamp: 1705977360000
X-Request-Id: 12345678-1234-1234-1234-123456789012
Content-Type: application/json

{
  "serverId": 123,
  "name": "MyServer",
  "memory": 4
}

Node receives and verifies:
✅ HTTPS certificate valid
✅ JWT token valid
✅ Timestamp within 5 minutes
✅ Request-Id not seen before
✅ HMAC signature matches payload

If all pass → Execute
If any fail → Reject with 403
```

### Testing Checklist:
- [ ] All inter-node traffic uses HTTPS
- [ ] Self-signed cert works (or Let's Encrypt)
- [ ] HMAC signature verification works
- [ ] Timestamp validation rejects old requests
- [ ] Replay attack prevented (duplicate request-id)
- [ ] Rate limiting working
- [ ] Audit log captures all requests
- [ ] Secret rotation API works
- [ ] Penetration test passes

---

## Implementation Timeline Visual

```
Week 1-2: SECURITY
├─ Generate SSL certs
├─ HTTPS on all nodes
├─ HMAC signatures
└─ Timestamp + request-id
    (Most critical, do first)

Week 3-4: DISTRIBUTED ARCHITECTURE
├─ Backup system
├─ WebSocket tunneling
├─ Port schema fix
└─ Multi-node coordination

Week 5-6: HARDENING
├─ Audit logging
├─ Rate limiting
├─ Secret rotation
└─ Certificate pinning

Week 7-8: TESTING & LAUNCH
├─ Security audit
├─ Load testing
├─ Disaster recovery
└─ Customer launch

Timeline: 6-8 weeks total
```

---

## Risk Priority Matrix

```
                HIGH EFFORT
                    ↑
                    │
   Risk 4 SECURITY  │     Risk 1 BACKUPS
   (2-3 weeks)      │     (2-3 weeks)
                    │
                    │
                    │
   Risk 3 PORTS     │     Risk 2 WEBSOCKET
   (3-5 days)       │     (2-3 weeks)
                    │
                    └─────────────────→
                   HIGH IMPACT

RECOMMENDATION:
1. Start with Risk 3 (quick win + foundation)
2. Add Risk 4 (security, critical)
3. Implement Risk 1 + 2 in parallel (bulk of work)
4. Deploy all together
```

---

## Grade Progression

```
TODAY:           C+ (64/100)
├─ Auth: 9/10 ✅
├─ Single-Node: 9/10 ✅
├─ Multi-Node: 2/10 ❌
├─ Backups: 0/10 ❌
├─ Security: 3/10 ❌
└─ WebSockets: 2/10 ❌

AFTER FIXES:     A+ (95/100)
├─ Auth: 10/10 ✅
├─ Single-Node: 10/10 ✅
├─ Multi-Node: 10/10 ✅
├─ Backups: 10/10 ✅
├─ Security: 10/10 ✅
└─ WebSockets: 9/10 ✅
```

---

## Quick Decision Tree

```
START: Ready to implement?
│
├─ YES → Go to DISTRIBUTED_SYSTEM_CHECKLIST.md (step-by-step)
│
└─ NO → Why not?
   │
   ├─ Need approval? → Read EXECUTIVE_SUMMARY.md
   ├─ Need details? → Read DISTRIBUTED_SYSTEM_AUDIT.md
   ├─ Need code? → Read CODE_TEMPLATES_IMPLEMENTATION.md
   └─ Need timeline? → Ask in README
```

---

## Risk Comparison Table

| Risk | Complexity | Time | Impact | Can Wait? |
|------|-----------|------|--------|-----------|
| Security | Medium | 3-4w | 🔴 CRITICAL | ❌ NO |
| Backups | High | 2-3w | 🔴 CRITICAL | ❌ NO |
| WebSocket | High | 2-3w | 🔴 CRITICAL | ❌ NO |
| Ports | Low | 3-5d | 🟡 HIGH | ⚠️ MAYBE |

**Bottom line:** Cannot launch until all 4 are done

---

## One-Page Checklist

```
BEFORE YOU LAUNCH TO PAYING CUSTOMERS:

Risk 1 - Backups:
☐ S3 bucket created
☐ backup-agent.js deployed
☐ Daily backups running
☐ Can restore from backup
☐ Retention policy working

Risk 2 - WebSocket:
☐ daemon.js listening on 8443
☐ Console works locally
☐ Console works cross-region
☐ Auto-reconnect working
☐ Load test: 1000 concurrent

Risk 3 - Ports:
☐ Schema: @@unique([nodeId, port])
☐ Migration run
☐ allocateServerPort() updated
☐ Ports allocate efficiently

Risk 4 - Security:
☐ HTTPS on all nodes (port 8443)
☐ HMAC signatures implemented
☐ Timestamps validate
☐ Request dedup working
☐ Secrets in AWS Secrets Manager
☐ Audit logging active
☐ Rate limiting enabled
☐ Penetration test passed

OVERALL:
☐ Grade improved from C+ to A+
☐ Load test passed
☐ Security audit passed
☐ Beta customers approved
☐ Documentation complete
☐ Ready to launch ✅
```

---

**For detailed information, see:** [DISTRIBUTED_SYSTEM_COMPLETE_PACKAGE.md](DISTRIBUTED_SYSTEM_COMPLETE_PACKAGE.md)

**Next step:** Pick ONE of these document guides based on your role:
- **Executive:** [DISTRIBUTED_SYSTEM_EXECUTIVE_SUMMARY.md](DISTRIBUTED_SYSTEM_EXECUTIVE_SUMMARY.md)
- **Architect:** [DISTRIBUTED_SYSTEM_AUDIT.md](DISTRIBUTED_SYSTEM_AUDIT.md)
- **Developer:** [DISTRIBUTED_SYSTEM_CHECKLIST.md](DISTRIBUTED_SYSTEM_CHECKLIST.md) + [CODE_TEMPLATES_IMPLEMENTATION.md](CODE_TEMPLATES_IMPLEMENTATION.md)
