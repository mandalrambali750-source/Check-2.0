# IMPLEMENTATION ROADMAP - MULTI-NODE DEPLOYMENT
**Status:** Phase 1 - Critical Path  
**Target Completion:** 48-72 hours  
**Team:** 1-2 developers (full-time)

---

## PHASE 1: FOUNDATION (CRITICAL - 12 HOURS)

### Task 1.1: Update Server Creation to Accept nodeId (2 hours)

**File:** `backend/src/controllers/serverController.js`

```javascript
// CURRENT CODE (❌ Missing nodeId)
const createServer = async (req, res) => {
  const { name, gameVersion, memory } = req.body;
  // ❌ No nodeId parameter
};

// UPDATED CODE (✅ With nodeId)
const createServer = async (req, res) => {
  const { name, gameVersion, memory, nodeId } = req.body;
  
  // If nodeId provided, verify node is ONLINE
  if (nodeId) {
    const node = await prisma.node.findUnique({
      where: { id: nodeId }
    });
    
    if (!node) {
      return res.status(404).json({ error: 'Node not found' });
    }
    
    if (node.status !== 'ONLINE') {
      return res.status(503).json({ error: 'Node is offline' });
    }
  }
  
  // Continue with creation...
};
```

**Testing:**
```bash
# Create server on specific node
curl -X POST http://localhost:3002/api/servers \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"name":"MyServer","gameVersion":"1.20","nodeId":"abc123"}'
```

---

### Task 1.2: Add Node Selection to CreateServerForm (2 hours)

**File:** `src/components/CreateServerForm.jsx`

**Changes:**
1. Add state for `selectedNode`
2. Fetch available nodes on component mount
3. Add `<select>` dropdown for location
4. Pass `nodeId` in POST request body

**Code Template:**
```javascript
const [selectedNode, setSelectedNode] = useState(null);
const [nodes, setNodes] = useState([]);

useEffect(() => {
  // Fetch ONLINE nodes
  fetch('http://localhost:3002/api/nodes?status=ONLINE', {
    headers: { Authorization: `Bearer ${token}` }
  })
    .then(r => r.json())
    .then(data => setNodes(data.nodes));
}, [token]);

// In form submission:
const payload = {
  name: formData.name,
  gameVersion: formData.gameVersion,
  memory: formData.memory,
  nodeId: selectedNode?.id  // ← Include this
};
```

---

### Task 1.3: Implement Remote Deployment Logic (3 hours)

**File:** `backend/src/controllers/serverController.js`

**New Function:**
```javascript
// After saving server to database, deploy to remote node
const deployServerToNode = async (server, node) => {
  try {
    const response = await fetch(`http://${node.ip}:8080/api/servers/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-node-secret': node.secret,
      },
      body: JSON.stringify({
        serverId: server.id,
        name: server.name,
        port: server.port,
        image: 'itzg/minecraft-server:latest',
        environment: {
          EULA: 'TRUE',
          VERSION: server.gameVersion,
          MEMORY: server.memory || '2G'
        }
      }),
      timeout: 10000
    });
    
    if (!response.ok) {
      throw new Error(`Deployment failed: ${response.statusText}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('Remote deployment error:', error);
    throw error;
  }
};

// In createServer, after DB save:
if (nodeId) {
  const node = await prisma.node.findUnique({ where: { id: nodeId } });
  
  try {
    await deployServerToNode(server, node);
    
    // Update status
    await prisma.server.update({
      where: { id: server.id },
      data: { status: 'STARTING' }
    });
  } catch (error) {
    // Mark as failed
    await prisma.server.update({
      where: { id: server.id },
      data: { 
        status: 'DEPLOY_FAILED',
        error: error.message
      }
    });
    
    throw error;
  }
}
```

---

### Task 1.4: Implement Secure Inter-Node Communication (4 hours)

**File:** `backend/src/utils/nodeRequest.js` (NEW FILE)

```javascript
const crypto = require('crypto');
const https = require('https');

/**
 * Make authenticated requests to remote nodes
 * Uses HMAC-SHA256 signatures for security
 */
function makeNodeRequest(nodeIp, nodeSecret, method, path, body) {
  return new Promise((resolve, reject) => {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const bodyStr = JSON.stringify(body || {});
    
    // Create signature: HMAC-SHA256(method|path|timestamp|body, secret)
    const payload = `${method}|${path}|${timestamp}|${bodyStr}`;
    const signature = crypto
      .createHmac('sha256', nodeSecret)
      .update(payload)
      .digest('hex');
    
    const options = {
      hostname: nodeIp,
      port: 8080,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'X-Signature': signature,
        'X-Timestamp': timestamp,
        'Content-Length': Buffer.byteLength(bodyStr)
      },
      rejectUnauthorized: false  // For self-signed certs in dev
    };
    
    const req = https.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data ? JSON.parse(data) : null
        });
      });
    });
    
    req.on('error', (error) => {
      reject(error);
    });
    
    if (bodyStr !== '{}') {
      req.write(bodyStr);
    }
    
    req.end();
  });
}

module.exports = { makeNodeRequest };
```

**Update serverController.js to use it:**
```javascript
const { makeNodeRequest } = require('../utils/nodeRequest');

// Replace old fetch-based deployment with:
const deployServerToNode = async (server, node) => {
  const response = await makeNodeRequest(
    node.ip,
    node.secret,
    'POST',
    '/api/servers/create',
    {
      serverId: server.id,
      name: server.name,
      port: server.port,
      image: 'itzg/minecraft-server:latest',
      environment: {
        EULA: 'TRUE',
        VERSION: server.gameVersion,
        MEMORY: server.memory || '2G'
      }
    }
  );
  
  if (response.status !== 200 && response.status !== 201) {
    throw new Error(`Deployment failed: ${response.body?.message}`);
  }
  
  return response.body;
};
```

---

### Task 1.5: Add Node Failure Handling (3 hours)

**File:** `backend/src/controllers/serverController.js`

```javascript
// Update createServer to handle failures gracefully
const createServer = async (req, res) => {
  try {
    // Save to DB first, before deployment attempt
    const server = await prisma.server.create({
      data: {
        name,
        gameVersion,
        nodeId,
        userId: req.user.id,
        status: nodeId ? 'DEPLOYING' : 'STARTING'  // ← Mark deploying if remote
      }
    });
    
    // If nodeId, attempt deployment
    if (nodeId) {
      const node = await prisma.node.findUnique({ where: { id: nodeId } });
      
      try {
        const deployStart = Date.now();
        await deployServerToNode(server, node);
        
        await prisma.server.update({
          where: { id: server.id },
          data: { status: 'STARTING' }
        });
        
      } catch (deployError) {
        // Deployment failed - mark server and return error
        await prisma.server.update({
          where: { id: server.id },
          data: { 
            status: 'DEPLOY_FAILED',
            error: deployError.message
          }
        });
        
        return res.status(503).json({
          success: false,
          message: 'Server created in database but failed to deploy to node',
          serverId: server.id,
          error: deployError.message
        });
      }
    }
    
    res.status(201).json({ success: true, server });
    
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};
```

---

## PHASE 2: DATA PROTECTION (10 HOURS)

### Task 2.1: Implement Remote Backup Orchestration (4 hours)

**File:** `backend/lib/backupEngine.js`

**Changes:**
```javascript
const backupServer = async (serverId) => {
  const server = await prisma.server.findUnique({
    where: { id: serverId },
    include: { node: true }
  });
  
  if (server.nodeId && server.node.status === 'ONLINE') {
    // Remote backup
    const response = await makeNodeRequest(
      server.node.ip,
      server.node.secret,
      'POST',
      `/api/backups/create`,
      {
        serverId,
        worldName: server.name,
        compressionLevel: 9
      }
    );
    
    if (response.status !== 200) {
      throw new Error(`Remote backup failed: ${response.body?.message}`);
    }
    
    // Log in database
    await prisma.backup.create({
      data: {
        serverId,
        filename: response.body.filename,
        size: response.body.size,
        hash: response.body.hash,
        location: server.node.location,
        nodeId: server.node.id
      }
    });
  } else {
    // Local backup (existing logic)
    // ...
  }
};
```

---

### Task 2.2: Add Backup Restoration from Remote (3 hours)

**File:** `backend/src/controllers/serverController.js`

```javascript
const restoreServerBackup = async (serverId, backupId) => {
  const backup = await prisma.backup.findUnique({
    where: { id: backupId },
    include: { server: { include: { node: true } } }
  });
  
  if (backup.nodeId) {
    // Restore from remote node
    const response = await makeNodeRequest(
      backup.server.node.ip,
      backup.server.node.secret,
      'POST',
      `/api/backups/restore`,
      {
        serverId,
        backupFilename: backup.filename
      }
    );
    
    if (response.status !== 200) {
      throw new Error(`Remote restore failed: ${response.body?.message}`);
    }
  } else {
    // Restore from local (existing logic)
    // ...
  }
};
```

---

### Task 2.3: Hash Node Secrets (1 hour)

**File:** `backend/src/routes/nodeRoutes.js`

```javascript
const crypto = require('crypto');

// When creating node
const hashedSecret = crypto
  .createHash('sha256')
  .update(secret)
  .digest('hex');

const newNode = await prisma.node.create({
  data: {
    name,
    ip,
    location,
    secretHash: hashedSecret,  // Store hash instead of plaintext
  }
});

// When verifying incoming requests
const verifyNodeSecret = (incomingSecret, storedHash) => {
  const incomingHash = crypto
    .createHash('sha256')
    .update(incomingSecret)
    .digest('hex');
  
  return incomingHash === storedHash;
};
```

---

## PHASE 3: USER EXPERIENCE (10 HOURS)

### Task 3.1: Implement WebSocket Console Tunneling (5 hours)

**File:** `backend/lib/socket.js`

```javascript
const WebSocket = require('ws');

io.on('connection', (socket) => {
  const { serverId } = socket.handshake.query;
  
  socket.on('console-input', async (command) => {
    const server = await prisma.server.findUnique({
      where: { id: serverId },
      include: { node: true }
    });
    
    if (!server.nodeId) {
      // Local: existing logic
      docker.getContainer(serverId).attach(...);
    } else {
      // Remote: WebSocket relay
      const remoteWsUrl = `wss://${server.node.ip}:8080/ws/console/${serverId}`;
      const remoteSocket = new WebSocket(remoteWsUrl, {
        headers: { 'X-Signature': getNodeSignature(server.node.secret) }
      });
      
      remoteSocket.on('message', (data) => {
        socket.emit('console-output', data);
      });
      
      remoteSocket.send(JSON.stringify({ type: 'input', command }));
    }
  });
});
```

---

## CHECKLIST TO LAUNCH

- [ ] Task 1.1: Update server creation for nodeId (2h)
- [ ] Task 1.2: Add node selection dropdown (2h)
- [ ] Task 1.3: Remote deployment logic (3h)
- [ ] Task 1.4: Secure inter-node communication (4h)
- [ ] Task 1.5: Node failure handling (3h)
- [ ] Task 2.1: Remote backup orchestration (4h)
- [ ] Task 2.2: Backup restoration (3h)
- [ ] Task 2.3: Hash node secrets (1h)
- [ ] Task 3.1: WebSocket console tunneling (5h)
- [ ] Database migration: `npx prisma migrate dev`
- [ ] Integration testing (3h)
- [ ] Load testing with 2+ nodes (2h)
- [ ] Security audit of HTTPS + HMAC (1h)

**Total: 35 hours**  
**Estimated Timeline: 4-5 days (full-time development)**

---

## QUICK START

1. **Right now:**
   ```bash
   npx prisma migrate dev --name add_node_model
   npm start
   ```

2. **Navigate to:** `http://localhost:3002/admin/nodes`

3. **Register your first remote VPS:**
   - Click "Link New Node"
   - Enter VPS details (IP, location, secret)
   - Click "Test Connection"
   - Click "Connect Node"

4. **Then implement Phase 1 tasks** (critical path)

---

**Next Action:** Start Task 1.1 - Update server creation controller
