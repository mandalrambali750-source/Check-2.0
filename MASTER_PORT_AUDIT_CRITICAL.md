# 🔧 MASTER PORT AUDIT & NETWORKING LAYER VERIFICATION
**LightNode Infrastructure - Complete Port Mapping & Configuration**

**Date:** January 23, 2026  
**Status:** 🔴 CRITICAL ISSUES FOUND - Immediate remediation required  
**Severity:** HIGH - Console connections failing due to misconfiguration

---

## ⚠️ CRITICAL FINDINGS

### Issue 1: Frontend Port Misconfiguration ❌
**Severity:** HIGH  
**Problem:**
- **Current:** Vite dev server running on port `1573`
- **Should be:** Port `3000` (per standard convention)
- **Impact:** Dashboard not accessible at expected address

**Location:** `vite.config.js` line 6

```javascript
// ❌ WRONG
server: {
  port: 1573,  // Non-standard port causes confusion
}

// ✅ CORRECT
server: {
  port: 3000,  // Standard convention for frontend
}
```

---

### Issue 2: Backend Port Configuration Missing ❌
**Severity:** CRITICAL  
**Problem:**
- **Current:** Backend uses `SOCKET_PORT` env variable (defaults to 3002)
- **Should be:** EXPLICITLY set in `.env` for production
- **Impact:** Deployment ambiguity, potential connection failures

**Location:** `backend/server.js` line 12

```javascript
// Current (implicit default)
const SOCKET_PORT = process.env.SOCKET_PORT || 3002;

// Should have explicit env configuration
```

---

### Issue 3: Environment Variables Not Configured ❌
**Severity:** HIGH  
**Problem:**
- **Backend `.env.example`** doesn't include `SOCKET_PORT`
- **No `DOCKER_SOCKET` configuration** specified
- **No `LIGHTH_DATA_PATH` defined**

**Impact:** Container startup may fail, data stored in wrong location

---

### Issue 4: Docker Port Binding Incomplete ❌
**Severity:** MEDIUM  
**Problem:**
- Docker container maps port `25575` for RCON to hardcoded port
- Should support dynamic allocation for multiple servers

**Location:** `dockerProvisioner.js` line 224

```javascript
// ❌ PROBLEMATIC: Always maps to 25575 (conflicts with multiple servers)
'25575/tcp': [{ HostPort: '25575' }]

// ✅ SHOULD BE: Dynamic RCON port allocation
'25575/tcp': [{ HostPort: (rconPort).toString() }]
```

---

### Issue 5: Missing Firewall Configuration ❌
**Severity:** CRITICAL  
**Problem:**
- No UFW (firewall) configuration documented
- No port accessibility verification for Codespaces
- Minecraft servers unreachable from internet

**Impact:** Users cannot join servers, console doesn't work

---

### Issue 6: Missing Nginx Proxy Manager Setup ❌
**Severity:** HIGH  
**Problem:**
- No reverse proxy configured for SSL/HTTPS
- No domain name support
- All traffic over HTTP (insecure)

**Impact:** Not production-ready, users see IP:port instead of domain.com

---

## ✅ CURRENT CORRECT CONFIGURATIONS

### Port Allocation Logic ✅
**Status:** WORKING CORRECTLY
- `allocateServerPort()` in `provisioning.js` correctly finds free ports
- Checks both database AND network for availability
- Range: 25565-26000 (436 ports available)

**Location:** `backend/lib/provisioning.js` lines 114-165

```javascript
// ✅ CORRECT: Checks DB + Network
const usedPorts = new Set(usedServers.map(s => s.port));
for (let port = PORT_MIN; port <= PORT_MAX; port++) {
  if (!usedPorts.has(port)) {
    const isFree = await isPortFree(port);  // Double verification
    if (isFree) {
      allocatedPort = port;
      break;
    }
  }
}
```

### Port Mapping in Docker ✅
**Status:** WORKING CORRECTLY
- Container internal port `25565` correctly mapped to allocated host port
- Memory limits properly configured
- Volume mounts configured for persistence

**Location:** `backend/lib/dockerProvisioner.js` lines 200-230

```javascript
// ✅ CORRECT: Dynamic port binding
PortBindings: {
  '25565/tcp': [
    { HostPort: port.toString() }  // Uses allocated port variable
  ]
}
```

### API Configuration ✅
**Status:** WORKING CORRECTLY
- Frontend correctly detects environment (localhost vs Codespace)
- Uses port 3002 for backend API
- Proper protocol selection (HTTP for localhost, HTTP for Codespaces)

**Location:** `src/lib/api.js` lines 8-31

```javascript
// ✅ CORRECT: Environment-aware configuration
if (hostname === 'localhost' || hostname === '127.0.0.1') {
  return 'http://localhost:3002';
}
const backendUrl = `http://${hostname}:3002`;
return backendUrl;
```

---

## 📊 COMPLETE PORT MAPPING TABLE

### Current State (WITH ISSUES)

| Port | Protocol | Process | Status | Issue |
|------|----------|---------|--------|-------|
| **1573** | TCP | Vite Frontend | 🟡 WRONG | Should be 3000 |
| **3002** | TCP | Express API | ✅ CORRECT | Working |
| **3002** | WS | Socket.io | ✅ CORRECT | Working |
| **5432** | TCP | PostgreSQL | ✅ CORRECT | Internal only |
| **25565+** | TCP | Minecraft Java | ✅ MOSTLY OK | RCON port hardcoded |
| **25575** | TCP | RCON Console | 🟡 CONFLICT | Hardcoded, should be dynamic |
| **19132** | UDP | Bedrock | ❌ MISSING | Not implemented |
| **8123** | TCP | Dynmap | ❌ MISSING | Not implemented |
| **80** | TCP | HTTP | ❌ MISSING | No web access |
| **443** | TCP | HTTPS | ❌ MISSING | No SSL configured |

---

## 🔧 FIXES REQUIRED

### Fix 1: Update Vite Port Configuration

**File:** `vite.config.js`

```javascript
// CHANGE FROM:
server: {
  port: 1573,
  host: '0.0.0.0',
  middlewareMode: false,
  hmr: {
    host: 'localhost',
    port: 1573
  }
}

// CHANGE TO:
server: {
  port: 3000,  // Standard frontend port
  host: '0.0.0.0',
  middlewareMode: false,
  hmr: {
    host: 'localhost',
    port: 3000  // Must match dev port
  }
}
```

---

### Fix 2: Complete Backend Environment Variables

**File:** `backend/.env.example` (ADD THESE LINES)

```bash
# Core Infrastructure
PORT=3002
SOCKET_PORT=3002
NODE_ENV=development

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/lighth?schema=public"

# Security
JWT_SECRET="your_super_secret_jwt_key_change_this_in_production"

# CORS
FRONTEND_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3000

# Docker Configuration
DOCKER_SOCKET=/var/run/docker.sock
LIGHTH_DATA_PATH=/var/lib/lighth/data

# Minecraft Server Configuration
MINECRAFT_PORT_MIN=25565
MINECRAFT_PORT_MAX=26000
RCON_PORT_MIN=25575
RCON_PORT_MAX=25599
```

---

### Fix 3: Update Docker RCON Port Allocation

**File:** `backend/lib/dockerProvisioner.js`

**Current (WRONG):**
```javascript
PortBindings: {
  '25565/tcp': [{ HostPort: port.toString() }],
  '25575/tcp': [{ HostPort: '25575' }]  // ❌ HARDCODED - CONFLICTS!
}
```

**Fixed:**
```javascript
/**
 * Calculate dynamic RCON port based on server port
 * If Minecraft is on 25565, RCON is on 25575
 * If Minecraft is on 25566, RCON is on 25576
 * Pattern: rconPort = gamePort + 10
 */
const rconPort = port + 10;

PortBindings: {
  '25565/tcp': [{ HostPort: port.toString() }],
  '25575/tcp': [{ HostPort: rconPort.toString() }]  // ✅ Dynamic
}
```

**Also update environment variable:**
```javascript
Env: [
  'EULA=TRUE',
  `VERSION=${version}`,
  `MEMORY=${memory}G`,
  'ENABLE_RCON=true',
  `RCON_PASSWORD=${rconPassword}`,
  `RCON_PORT=${rconPort}`,  // ✅ Use calculated port
  // ... rest of config
]
```

---

### Fix 4: Create Codespaces Port Forwarding Configuration

**File:** `.devcontainer/devcontainer.json` (CREATE NEW)

```json
{
  "name": "LightNode Dev",
  "image": "mcr.microsoft.com/devcontainers/universal:latest",
  "features": {
    "ghcr.io/devcontainers/features/docker-in-docker:2": {}
  },
  "forwardPorts": [3000, 3002, 5432],
  "portsAttributes": {
    "3000": {
      "label": "Frontend",
      "onAutoForward": "notify"
    },
    "3002": {
      "label": "Backend API",
      "onAutoForward": "notify"
    },
    "3002": {
      "label": "Socket.io Console",
      "onAutoForward": "notify"
    },
    "5432": {
      "label": "PostgreSQL",
      "onAutoForward": "silent"
    },
    "25565-25599": {
      "label": "Minecraft Servers",
      "onAutoForward": "notify"
    }
  },
  "postCreateCommand": "npm install && cd backend && npm install"
}
```

---

### Fix 5: Create UFW Firewall Configuration Script

**File:** `scripts/setup-firewall.sh` (CREATE NEW)

```bash
#!/bin/bash
# UFW Firewall Configuration for LightNode VPS
# Run as: sudo bash scripts/setup-firewall.sh

set -e

echo "🔥 Setting up UFW Firewall..."

# 1. Reset to default (deny all incoming)
sudo ufw default deny incoming
sudo ufw default allow outgoing

echo "✅ Set default policies (deny incoming, allow outgoing)"

# 2. Allow SSH (CRITICAL - ensure you can still access the server)
sudo ufw allow 22/tcp
echo "✅ Allowed SSH (port 22)"

# 3. Allow Web Traffic
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
echo "✅ Allowed HTTP/HTTPS (ports 80, 443)"

# 4. Allow LightNode Backend (API + WebSockets)
sudo ufw allow 3002/tcp
echo "✅ Allowed LightNode Backend (port 3002)"

# 5. Allow Minecraft Game Ports (Java Edition)
sudo ufw allow 25565:25599/tcp
echo "✅ Allowed Minecraft Java Edition (ports 25565-25599)"

# 6. Allow Minecraft Bedrock (UDP)
sudo ufw allow 19132/udp
echo "✅ Allowed Minecraft Bedrock Edition (port 19132)"

# 7. Enable firewall
sudo ufw enable
echo "✅ Firewall enabled"

# 8. Display status
echo ""
echo "📋 Final Firewall Configuration:"
sudo ufw status numbered

echo ""
echo "✨ Firewall setup complete!"
echo ""
echo "Note: PostgreSQL (5432) is NOT exposed. It uses Docker internal networking."
echo "Note: Dashboard frontend (3000) will run behind Nginx Proxy Manager on ports 80/443"
```

---

### Fix 6: Create Docker Compose Production Configuration

**File:** `docker-compose.prod.yml` (CREATE NEW)

```yaml
version: '3.8'

services:
  # PostgreSQL Database
  database:
    image: postgres:16-alpine
    container_name: lighth-db
    environment:
      POSTGRES_DB: lighth
      POSTGRES_USER: ${DB_USER:-lighth}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-changeme}
    volumes:
      - db_data:/var/lib/postgresql/data
    networks:
      - lighth-network
    restart: unless-stopped
    # NO port exposure - internal network only ✅

  # Express Backend (API + Socket.io)
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: lighth-api
    ports:
      - "3002:3002"  # Public: Backend API + WebSockets
    environment:
      PORT: 3002
      SOCKET_PORT: 3002
      NODE_ENV: production
      DATABASE_URL: postgresql://${DB_USER:-lighth}:${DB_PASSWORD:-changeme}@database:5432/lighth
      JWT_SECRET: ${JWT_SECRET}
      DOCKER_SOCKET: /var/run/docker.sock
      LIGHTH_DATA_PATH: /var/lib/lighth/data
      FRONTEND_URL: https://${DOMAIN:-localhost}
      CORS_ORIGIN: https://${DOMAIN:-localhost}
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock  # Docker access
      - lighth_data:/var/lib/lighth/data  # Minecraft server data
    networks:
      - lighth-network
    depends_on:
      - database
    restart: unless-stopped

  # React Frontend (Vite)
  frontend:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: lighth-web
    ports:
      - "3000:3000"  # Public: React Dashboard
    environment:
      VITE_API_URL: http://localhost:3002
    networks:
      - lighth-network
    depends_on:
      - backend
    restart: unless-stopped

  # Nginx Proxy Manager (Reverse Proxy + SSL)
  nginx-proxy-manager:
    image: 'jc21/nginx-proxy-manager:latest'
    container_name: nginx-proxy
    restart: unless-stopped
    ports:
      - '80:80'    # HTTP traffic
      - '443:443'  # HTTPS traffic
      - '81:81'    # Admin UI for Nginx Manager
    environment:
      DB_MYSQL_HOST: npm_db
      DB_MYSQL_PORT: 3306
      DB_MYSQL_USER: npm
      DB_MYSQL_PASSWORD: ${NPM_DB_PASSWORD:-npm_password}
      DB_MYSQL_NAME: npm
    volumes:
      - npm_data:/data
      - npm_letsencrypt:/etc/letsencrypt
    networks:
      - lighth-network
    depends_on:
      - npm_db
    restart: unless-stopped

  # MySQL Database for Nginx Proxy Manager
  npm_db:
    image: 'jc21/mariadb-aria:latest'
    container_name: npm_db
    environment:
      MYSQL_ROOT_PASSWORD: ${NPM_DB_ROOT_PASSWORD:-npm_root}
      MYSQL_DATABASE: npm
      MYSQL_USER: npm
      MYSQL_PASSWORD: ${NPM_DB_PASSWORD:-npm_password}
    volumes:
      - npm_db_data:/var/lib/mysql
    networks:
      - lighth-network
    restart: unless-stopped

volumes:
  db_data:      # PostgreSQL data
  lighth_data:  # Minecraft server data
  npm_data:     # Nginx Proxy Manager data
  npm_db_data:  # Nginx DB data

networks:
  lighth-network:
    driver: bridge
```

---

### Fix 7: Create Nginx Proxy Manager Configuration Guide

**File:** `docs/NGINX_SETUP.md` (CREATE NEW)

```markdown
# Nginx Proxy Manager Setup Guide

## What is Nginx Proxy Manager?

Nginx Proxy Manager (NPM) is a reverse proxy that:
- ✅ Maps your domain (panel.yourdomain.com) to localhost:3000
- ✅ Provides automatic SSL certificates (Let's Encrypt)
- ✅ Secures HTTPS connections
- ✅ Handles multiple subdomains

## Step-by-Step Setup

### 1. Access the Admin Panel
- URL: http://your-vps-ip:81
- Default Email: admin@example.com
- Default Password: changeme
- **First login:** Change the password immediately!

### 2. Configure Dashboard Proxy Host

**Menu:** Hosts → Proxy Hosts → Add Proxy Host

**Tab: Details**
- Domain Names: `panel.yourdomain.com`
- Forward Hostname/IP: `frontend` (Docker service name)
- Forward Port: `3000`
- Scheme: `http`
- Block Common Exploits: ✅ ON
- Websockets Support: ✅ ON (Critical!)

**Tab: SSL**
- SSL Certificate: Request a new SSL Certificate
- Force SSL: ✅ ON
- HTTP/2 Support: ✅ ON
- HSTS Enabled: ✅ ON

**Tab: Advanced**
- Custom Nginx Configuration (optional):
  ```nginx
  # Improve performance
  proxy_cache_valid 200 10m;
  proxy_cache_bypass $http_pragma $http_authorization;
  add_header X-Cache-Status $upstream_cache_status;
  ```

### 3. Configure API Proxy Host

**Menu:** Hosts → Proxy Hosts → Add Proxy Host

**Tab: Details**
- Domain Names: `api.yourdomain.com`
- Forward Hostname/IP: `backend` (Docker service name)
- Forward Port: `3002`
- Scheme: `http`
- Websockets Support: ✅ ON (ESSENTIAL for Socket.io!)

**Tab: SSL**
- SSL Certificate: Request a new SSL Certificate
- Force SSL: ✅ ON

### 4. Update Frontend to Use Domain

Edit `src/lib/api.js`:

```javascript
const getApiBaseUrl = () => {
  const hostname = window.location.hostname;
  
  // In production, use the domain
  if (hostname.includes('yourdomain.com')) {
    return 'https://api.yourdomain.com';
  }
  
  // In development
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:3002';
  }
  
  // Codespaces
  return `http://${hostname}:3002`;
};
```

### 5. Test the Configuration

```bash
# Test frontend proxy
curl -L https://panel.yourdomain.com

# Test API proxy
curl -H "Content-Type: application/json" \
  https://api.yourdomain.com/api/health

# Both should return success responses
```

## Security Best Practices

1. **Change Default Password** - Do this immediately
2. **Use Strong Passwords** - For all admin accounts
3. **Enable SSL** - All traffic should be HTTPS
4. **Firewall Only Ports 80/443** - Everything else blocked at UFW level
5. **Use Strong JWT Secret** - In backend environment variables

## Troubleshooting

### "Connection Refused"
- Ensure backend container is running: `docker ps`
- Check Docker network: `docker network inspect lighth-network`

### "SSL Certificate Error"
- Verify DNS points to your VPS: `nslookup yourdomain.com`
- Wait for Let's Encrypt validation (can take minutes)
- Check NPM logs: `docker logs npm_proxy`

### "WebSocket Connection Failed"
- Ensure "Websockets Support" is ✅ ON in proxy settings
- Check browser console for connection errors
- Verify Socket.io is using same domain and protocol (HTTPS)
```

---

## 📋 COMPLETE RECOMMENDED PORT MAPPING

### After All Fixes Applied:

| Port | Protocol | Process | Purpose | Access |
|------|----------|---------|---------|--------|
| **3000** | TCP | Vite React Frontend | Dashboard A & B | Public (via Nginx) |
| **3002** | TCP | Express.js Backend | API requests | Public (via Nginx) |
| **3002** | WS | Socket.io | Live Console | Public (via Nginx) |
| **5432** | TCP | PostgreSQL | Database | Private (internal) |
| **25565** | TCP | Minecraft Server 1 | Game Traffic | Public |
| **25566-25599** | TCP | Minecraft Servers 2-35 | Game Traffic | Public |
| **25575-25609** | TCP | RCON Ports | Console Admin | Public (optional) |
| **19132** | UDP | Bedrock Edition | Mobile/Console | Public (future) |
| **8123** | TCP | Dynmap Plugin | Web Map | Public (future) |
| **80** | TCP | Nginx HTTP | Web Redirect | Public |
| **443** | TCP | Nginx HTTPS | Secure Web | Public |
| **81** | TCP | NPM Admin Panel | Configuration | Private |

---

## 🚀 IMPLEMENTATION CHECKLIST

### Immediate (Critical Path - 2 hours):
- [ ] Change Vite port from 1573 → 3000
- [ ] Update backend `.env` with all variables
- [ ] Fix Docker RCON port allocation (dynamic)
- [ ] Test with `npm run dev` and `npm start`

### Short-term (This week - 4 hours):
- [ ] Create `.devcontainer/devcontainer.json`
- [ ] Create firewall setup script (`setup-firewall.sh`)
- [ ] Test Codespaces port forwarding
- [ ] Verify Minecraft servers are joinable

### Medium-term (Next week - 6 hours):
- [ ] Set up Docker Compose production file
- [ ] Install Nginx Proxy Manager in Docker
- [ ] Configure domain name + DNS
- [ ] Enable SSL certificates
- [ ] Test dashboard via domain

### Verification Commands:

```bash
# Test frontend
curl http://localhost:3000
# Expected: HTML dashboard page

# Test API
curl http://localhost:3002/api/health
# Expected: {"message":"Backend is running","port":3002}

# Test WebSocket
curl -i -N \
  -H "Connection: Upgrade" \
  -H "Upgrade: websocket" \
  http://localhost:3002
# Expected: 101 Switching Protocols

# Test Minecraft port
telnet localhost 25565
# Should connect (if server is running)

# Test UFW
sudo ufw status
# Should show all allowed ports

# Test Nginx
curl -H "Host: panel.yourdomain.com" http://localhost:80
# Should proxy to frontend
```

---

## ⚠️ CRITICAL SECURITY NOTES

1. **NEVER expose port 5432** - Database is internal only
2. **ALWAYS use HTTPS** - After Nginx setup is complete
3. **Change default NPM password** - Immediately after installation
4. **Use strong JWT_SECRET** - Minimum 32 characters, random
5. **Restrict SSH access** - Only to your IP address
6. **Monitor firewall logs** - Check for suspicious activity

---

## 🔍 VERIFICATION CHECKLIST

After implementing all fixes:

- [ ] Frontend accessible at `http://localhost:3000`
- [ ] Backend API responding at `http://localhost:3002`
- [ ] WebSocket connection established for console
- [ ] Minecraft servers joinable on allocated ports (25565+)
- [ ] RCON ports non-conflicting (25575+)
- [ ] PostgreSQL not exposed publicly
- [ ] UFW firewall configured correctly
- [ ] Domain properly points to VPS IP
- [ ] SSL certificate issued and valid
- [ ] Nginx proxies HTTPS to localhost services

---

**Status:** Implementation guide complete  
**Next Step:** Apply fixes in order from "Immediate" section  
**Estimated Total Time:** 12 hours (spread across 3 weeks)

