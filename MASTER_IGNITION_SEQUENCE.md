# 🚀 MASTER IGNITION SEQUENCE - LightNode Production Launch

**Purpose:** Complete step-by-step guide to bring entire LightNode ecosystem online from scratch  
**Target:** Production environment (Master VPS + Remote Agent)  
**Status:** Ready to execute  
**Date:** January 23, 2026

---

## TABLE OF CONTENTS

1. **Pre-Launch Verification**
2. **Phase 1: Core Infrastructure (Master VPS)**
3. **Phase 2: Remote Agent (Germany Node)**
4. **Phase 3: First Run Smoke Tests**
5. **Phase 4: Auto-Restart Configuration**
6. **Phase 5: Production Go-Live**
7. **Troubleshooting Reference**

---

## ⚠️ PRE-LAUNCH VERIFICATION

**Before you begin, verify you have:**

```bash
# 1. SSH access to Master VPS
ssh root@your-master-vps.com
echo "✅ Master VPS accessible"

# 2. SSH access to Remote Agent (Germany)
ssh root@germany-vps.com
echo "✅ Germany Node accessible"

# 3. Docker installed on both VPS
docker --version
# Expected: Docker version 20.10+

# 4. Node.js installed
node --version
# Expected: v18.0.0 or higher

# 5. PostgreSQL installed on Master
psql --version
# Expected: psql (PostgreSQL) 13.0+
```

**If any fail, stop and fix before proceeding.**

---

# 🔧 PHASE 1: CORE INFRASTRUCTURE (MASTER VPS)

## Step 1.1: Database Initialization

### Start PostgreSQL

```bash
# Check if PostgreSQL is running
sudo systemctl status postgresql

# If not running, start it
sudo systemctl start postgresql

# Enable auto-start on reboot
sudo systemctl enable postgresql

# Verify it's running
sudo systemctl status postgresql
# Expected output: active (running)
```

### Create Database and User

```bash
# Switch to postgres user
sudo -u postgres psql

# Run these SQL commands inside psql:
CREATE DATABASE lighth_production;
CREATE USER lighth_admin WITH PASSWORD 'your-secure-password-here';
ALTER ROLE lighth_admin WITH CREATEDB;
GRANT ALL PRIVILEGES ON DATABASE lighth_production TO lighth_admin;
\q

# Verify database exists
sudo -u postgres psql -l | grep lighth_production
# Expected: lighth_production | lighth_admin
```

### Configure PostgreSQL for Production

```bash
# Edit PostgreSQL configuration
sudo nano /etc/postgresql/13/main/postgresql.conf

# Find and verify these settings:
# listen_addresses = '*'           # Accept remote connections
# max_connections = 200             # Support concurrent users
# shared_buffers = 256MB            # Memory for caching

# Find and verify pg_hba.conf (access control)
sudo nano /etc/postgresql/13/main/pg_hba.conf

# Add line for remote connections (if needed for agent):
# host    lighth_production    lighth_admin    0.0.0.0/0    md5

# Restart PostgreSQL to apply changes
sudo systemctl restart postgresql
```

### Push Prisma Schema to Database

```bash
# Navigate to backend directory
cd /var/www/lighth/backend

# Install dependencies (if not already done)
npm install

# Set environment variables
export DATABASE_URL="postgresql://lighth_admin:your-password@localhost:5432/lighth_production"

# Push Prisma schema to database
npx prisma db push --skip-generate

# Expected output:
# ✓ Database synced to the schema. Ready to use 🚀

# Verify migrations ran
npx prisma migrate status
# Expected: All migrations have been applied
```

### Health Check - Database

```bash
# Test database connection
sudo -u postgres psql -d lighth_production -c "SELECT NOW();"

# Expected output: Current timestamp

# Check Prisma can connect
npx prisma db execute --stdin <<< "SELECT 1"

# Expected: (1)
```

✅ **Database initialized and ready**

---

## Step 1.2: Backend API Setup

### Install Dependencies

```bash
cd /var/www/lighth/backend

# Install all npm packages
npm ci

# Expected: added X packages in Ys
```

### Create Production Environment File

```bash
# Create .env file
sudo nano /var/www/lighth/backend/.env
```

**Paste these environment variables:**

```bash
# DATABASE
DATABASE_URL="postgresql://lighth_admin:your-secure-password@localhost:5432/lighth_production"

# JWT SECRET (generate with: openssl rand -base64 32)
JWT_SECRET="your-long-random-jwt-secret-here"

# NODE SECRET (for agent authentication)
NODE_SECRET="your-node-secret-here"

# API CONFIGURATION
PORT=3002
NODE_ENV=production
FRONTEND_URL="https://yourdomain.com"

# DOCKER
DOCKER_SOCKET="/var/run/docker.sock"

# LOGGING
LOG_LEVEL="info"
LOG_DIR="/var/log/lighth"

# OPTIONAL: Multi-node
MULTI_NODE_ENABLED=true
```

### Build Backend (TypeScript Compilation)

```bash
cd /var/www/lighth/backend

# If you have a build script
npm run build

# If backend is JavaScript only, skip this step
```

### Install and Configure PM2

```bash
# Install PM2 globally
sudo npm install -g pm2

# Create PM2 ecosystem file
sudo nano /var/www/lighth/backend/ecosystem.config.js
```

**Paste this ecosystem configuration:**

```javascript
module.exports = {
  apps: [
    {
      name: 'lighth-backend',
      script: './server.js', // or index.js depending on your structure
      instances: 'max',
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'production',
        PORT: 3002
      },
      // Logging
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      error_file: '/var/log/lighth/backend-error.log',
      out_file: '/var/log/lighth/backend-out.log',
      log_file: '/var/log/lighth/backend-combined.log',
      // Auto restart
      max_memory_restart: '1G',
      max_restarts: 10,
      min_uptime: '10s',
      // Graceful shutdown
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 3000
    },
    {
      name: 'lighth-frontend',
      script: 'serve',
      args: '-s build -l 3000',
      cwd: '/var/www/lighth/frontend',
      instances: 1,
      env: {
        NODE_ENV: 'production'
      },
      error_file: '/var/log/lighth/frontend-error.log',
      out_file: '/var/log/lighth/frontend-out.log'
    }
  ]
};
```

### Create Log Directory

```bash
# Create log directory
sudo mkdir -p /var/log/lighth

# Set permissions
sudo chown -R $USER:$USER /var/log/lighth

# Verify
ls -la /var/log/lighth/
# Expected: drwxr-xr-x (ownership shows your user)
```

### Start Backend with PM2

```bash
cd /var/www/lighth/backend

# Start backend using ecosystem config
pm2 start ecosystem.config.js --only lighth-backend

# Expected output:
# ⠋ [PM2] Spawning PM2 daemon...
# ✓ [PM2] PM2 daemon has been successfully spawned
# ✓ [PM2] App [lighth-backend:0] started...

# Verify it's running
pm2 list
# Expected: lighth-backend | 0 | online | cluster

# Check logs
pm2 logs lighth-backend --lines 20
# Expected: Server listening on port 3002
```

### Health Check - Backend

```bash
# Test backend is responding
curl -s http://localhost:3002/api/health | jq .

# Expected:
# {
#   "status": "ok",
#   "uptime": 1234
# }

# If you don't have /api/health endpoint, test with:
curl -v http://localhost:3002/

# Expected: 200 OK or redirect to login
```

✅ **Backend initialized and running**

---

## Step 1.3: Frontend Build and Serve

### Build Frontend

```bash
cd /var/www/lighth/frontend

# Install dependencies
npm ci

# Build for production
npm run build

# Expected output:
# ✓ built in Xs
# dist/
# ├── index.html
# └── assets/
```

### Configure Nginx as Reverse Proxy

```bash
# Install Nginx (if not installed)
sudo apt-get install -y nginx

# Create Nginx configuration
sudo nano /etc/nginx/sites-available/lighth
```

**Paste this Nginx configuration:**

```nginx
upstream backend {
    server 127.0.0.1:3002;
}

upstream frontend {
    server 127.0.0.1:3000;
}

server {
    listen 80;
    listen [::]:80;
    server_name yourdomain.com www.yourdomain.com;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    # SSL certificates (from Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;

    # Logging
    access_log /var/log/nginx/lighth-access.log;
    error_log /var/log/nginx/lighth-error.log;

    # Frontend static files
    location / {
        proxy_pass http://frontend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Backend API
    location /api/ {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # Timeouts for long-running requests
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # WebSocket support
    location /socket.io {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        
        # WebSocket timeouts
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
    }
}
```

### Enable SSL Certificate

```bash
# Install Certbot (Let's Encrypt)
sudo apt-get install -y certbot python3-certbot-nginx

# Get SSL certificate (automatic)
sudo certbot certonly --standalone -d yourdomain.com -d www.yourdomain.com

# Verify certificate
sudo ls -la /etc/letsencrypt/live/yourdomain.com/

# Expected: fullchain.pem and privkey.pem files present
```

### Enable Nginx Site

```bash
# Create symlink to enable site
sudo ln -s /etc/nginx/sites-available/lighth /etc/nginx/sites-enabled/lighth

# Remove default site
sudo rm /etc/nginx/sites-enabled/default

# Test Nginx configuration
sudo nginx -t
# Expected: test successful

# Start Nginx
sudo systemctl start nginx
sudo systemctl enable nginx

# Verify status
sudo systemctl status nginx
# Expected: active (running)
```

### Start Frontend with PM2

```bash
cd /var/www/lighth/frontend

# Start frontend using PM2
pm2 start ecosystem.config.js --only lighth-frontend

# Verify
pm2 list
# Expected: lighth-frontend | 0 | online
```

### Health Check - Frontend & Nginx

```bash
# Test HTTPS access
curl -s https://yourdomain.com -H "Host: yourdomain.com" | head -20
# Expected: <!DOCTYPE html> (beginning of HTML)

# Test API through proxy
curl -s https://yourdomain.com/api/health | jq .
# Expected: { "status": "ok" }

# Check Nginx logs
sudo tail -f /var/log/nginx/lighth-access.log
# Expected: GET / 200
```

✅ **Frontend built and served behind Nginx**

---

# 🌍 PHASE 2: REMOTE AGENT (GERMANY NODE)

## Step 2.1: Agent Infrastructure

### Connect to Germany VPS

```bash
ssh root@germany-vps-ip.com
cd /opt/lighth
```

### Create Agent Environment File

```bash
sudo nano /opt/lighth/.env
```

**Paste these environment variables (MUST MATCH Master Backend):**

```bash
# CRITICAL: These must match Master Backend exactly
NODE_SECRET="your-node-secret-here"  # Same as backend NODE_SECRET
JWT_SECRET="your-jwt-secret-here"    # Same as backend JWT_SECRET

# Agent Configuration
AGENT_PORT=3002
NODE_ENV=production
AGENT_NAME="Germany Node"
AGENT_REGION="eu-central-1"

# Docker
DOCKER_SOCKET="/var/run/docker.sock"

# Master Backend Connection
MASTER_URL="https://yourdomain.com"
MASTER_API_PORT=3002

# Logging
LOG_LEVEL="info"
LOG_DIR="/var/log/lighth-agent"
```

### Create Log Directory

```bash
sudo mkdir -p /var/log/lighth-agent
sudo chown $USER:$USER /var/log/lighth-agent
```

### Verify Docker Access

```bash
# Check if Docker daemon is running
docker ps

# Expected: CONTAINER ID IMAGE COMMAND ...
#          (even if no containers running)

# Verify user permissions for Docker socket
ls -la /var/run/docker.sock
# Expected: srw-rw---- 1 root docker

# Add current user to docker group (so sudo not needed)
sudo usermod -aG docker $USER
newgrp docker

# Test Docker without sudo
docker ps
# Expected: Works without sudo
```

### Install Agent Dependencies

```bash
cd /opt/lighth

# Install Node.js dependencies
npm ci

# Expected: added X packages
```

## Step 2.2: Agent Startup

### Start Agent with PM2

```bash
# Create PM2 config for agent
cat > /opt/lighth/ecosystem.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'lighth-agent',
      script: './agent.js',
      instances: 1,
      env: {
        NODE_ENV: 'production'
      },
      error_file: '/var/log/lighth-agent/agent-error.log',
      out_file: '/var/log/lighth-agent/agent-out.log',
      log_file: '/var/log/lighth-agent/agent-combined.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      max_memory_restart: '512M',
      max_restarts: 10,
      min_uptime: '10s',
      kill_timeout: 5000
    }
  ]
};
EOF

# Start agent
pm2 start ecosystem.config.js --only lighth-agent

# Verify
pm2 list
# Expected: lighth-agent | 0 | online
```

### Health Check - Agent Docker Socket

```bash
# Test Docker API through agent
cd /opt/lighth

# Create health check script
cat > docker-health-check.js << 'EOF'
const Docker = require('dockerode');
const docker = new Docker({
  socketPath: process.env.DOCKER_SOCKET || '/var/run/docker.sock'
});

docker.listContainers((err, containers) => {
  if (err) {
    console.error('❌ Docker connection failed:', err.message);
    process.exit(1);
  }
  console.log('✅ Docker socket accessible');
  console.log('   Containers running:', containers.length);
  process.exit(0);
});
EOF

# Run health check
node docker-health-check.js
# Expected: ✅ Docker socket accessible
```

✅ **Agent installed and running on Germany node**

---

# ✅ PHASE 3: FIRST RUN SMOKE TESTS

## Step 3.1: Verify Master-Agent Handshake

### Check Backend Logs for Agent Registration

```bash
# On Master VPS, check backend logs
cd /var/www/lighth/backend
pm2 logs lighth-backend

# Look for these messages:
# [NodeHealth] Checking health of Germany Node at <ip>
# [NodeController] Health check passed
# [Agent Connection] ✅ Germany Node authenticated

# Expected: Agent should appear in node list
```

### Register Germany Node via API

```bash
# On Master VPS, register the node
curl -X POST https://yourdomain.com/api/nodes \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "name": "Germany Node",
    "ip": "germany-vps-ip.com",
    "secret": "your-node-secret-here",
    "region": "eu-central-1"
  }'

# Expected response:
# {
#   "success": true,
#   "node": {
#     "id": "node-id",
#     "name": "Germany Node",
#     "status": "ONLINE"
#   }
# }
```

### Verify Connection in Dashboard

```bash
# Visit https://yourdomain.com
# Login with test account

# Expected on Dashboard A:
# - See "Add Node" option
# - See "Germany Node" listed with status "ONLINE"
```

✅ **Master-Agent handshake verified**

## Step 3.2: First Container Creation Test

### Test via Dashboard B

```bash
# In browser, go to Dashboard A
# Click "+ Create Server"

# Fill in:
Name: "Test Server"
Memory: "4 GB"
Node: "Germany Node"
Status: "online"

# Click "Create Server"
# Expected: Success notification
# Dashboard redirects to Dashboard B (Server Manager)
```

### Verify Server in Logs

```bash
# Master backend logs
pm2 logs lighth-backend

# Expected messages:
# [Server Creation] Created server 1 for user 1
# [Docker Launch] Launching Minecraft server in container...
# [Docker Launch] ✅ Container launched: abc123def456

# Germany agent logs
ssh root@germany-vps.com
pm2 logs lighth-agent

# Expected messages:
# [Docker] Creating container mc-1-test-server
# [Docker] Container started: abc123def456
```

### Test WebSocket Console Connection

```bash
# In browser, Dashboard B → Console tab
# Open Developer Tools (F12) → Network tab
# Look for "socket.io" WebSocket connection

# Expected WebSocket events:
# CONNECT (200)
# MESSAGE: console-output (text data)

# Type in console: "say Server is running!"
# Expected in Minecraft logs: "Server is running!"
```

### Check Container is Running

```bash
# On Germany node
docker ps

# Expected:
# CONTAINER ID  IMAGE                      STATUS
# abc123def456  itzg/minecraft-server:latest  Up 2 minutes

# Check logs
docker logs abc123def456

# Expected:
# [Server thread/INFO]: [ServerListPingManager] Pinged from ...
# Done (X.XXXs)! For help, type "help"
```

✅ **First container created and WebSocket verified**

---

# 🔄 PHASE 4: AUTO-RESTART CONFIGURATION

## Step 4.1: PM2 Startup Hook

### Save PM2 Configuration

```bash
# On Master VPS
pm2 save
# Expected: [PM2] Saving current process list...

# On Germany VPS
pm2 save
# Expected: [PM2] Saving current process list...
```

### Generate Startup Scripts

```bash
# On Master VPS
pm2 startup systemd -u $USER --hp /home/$USER
# This outputs a command to run - COPY AND PASTE IT

# Example output:
# [PM2] To setup the startup script, copy/paste this command:
# sudo env PATH=$PATH:/usr/bin /usr/local/lib/node_modules/pm2/bin/pm2 startup systemd -u ubuntu --hp /home/ubuntu

# Run the suggested command
sudo env PATH=$PATH:/usr/bin /usr/local/lib/node_modules/pm2/bin/pm2 startup systemd -u $USER --hp /home/$USER

# Verify
sudo systemctl status pm2-$USER
# Expected: active (running)
```

### Repeat on Germany Node

```bash
# SSH to Germany node
ssh root@germany-vps.com

pm2 save
pm2 startup systemd -u root --hp /root
# Copy and run the suggested command

sudo env PATH=$PATH:/usr/bin /usr/local/lib/node_modules/pm2/bin/pm2 startup systemd -u root --hp /root
```

## Step 4.2: PostgreSQL Auto-Restart

```bash
# On Master VPS
sudo systemctl enable postgresql

# Verify
sudo systemctl is-enabled postgresql
# Expected: enabled
```

## Step 4.3: Nginx Auto-Restart

```bash
# On Master VPS
sudo systemctl enable nginx

# Verify
sudo systemctl is-enabled nginx
# Expected: enabled
```

## Step 4.4: SSL Certificate Auto-Renewal

```bash
# On Master VPS
sudo certbot renew --dry-run
# Expected: Cert renewal would succeed

# Certbot automatically creates renewal timer
sudo systemctl status certbot.timer
# Expected: active (running)
```

### Test Full Restart

```bash
# On Master VPS
# Reboot the system
sudo reboot

# Wait 30 seconds for boot
sleep 30

# SSH back in and verify everything
ssh root@yourdomain.com

# Check all services
pm2 list
# Expected: lighth-backend and lighth-frontend ONLINE

systemctl status postgresql
# Expected: active (running)

systemctl status nginx
# Expected: active (running)

# Check website
curl -s https://yourdomain.com | head -5
# Expected: <!DOCTYPE html>
```

✅ **Auto-restart configured**

---

# 🎬 PHASE 5: PRODUCTION GO-LIVE

## Step 5.1: Final Verification Checklist

**Run through this checklist before going live:**

```bash
# ═══════════════════════════════════════════════════════════
# MASTER VPS CHECKS
# ═══════════════════════════════════════════════════════════

# 1. Database Health
psql -d lighth_production -c "SELECT COUNT(*) FROM \"User\";" 2>/dev/null
# Expected: at least 0 (table exists)

# 2. Backend Running
pm2 list | grep lighth-backend
# Expected: online

# 3. Backend Responding
curl -s http://localhost:3002/api/health | jq .status
# Expected: "ok"

# 4. Frontend Running  
pm2 list | grep lighth-frontend
# Expected: online

# 5. Nginx Proxy Working
curl -s https://yourdomain.com/api/health | jq .status
# Expected: "ok"

# 6. SSL Certificate Valid
sudo certbot certificates | grep yourdomain.com
# Expected: VALID, Expiry date in future

# 7. WebSocket Proxy Working
curl -v https://yourdomain.com/socket.io/
# Expected: 200 OK (WebSocket upgrade available)

# ═══════════════════════════════════════════════════════════
# GERMANY NODE CHECKS
# ═══════════════════════════════════════════════════════════

ssh root@germany-vps.com

# 1. Agent Running
pm2 list | grep lighth-agent
# Expected: online

# 2. Docker Working
docker ps
# Expected: Container list (even if empty)

# 3. Docker Socket Accessible
ls -la /var/run/docker.sock
# Expected: Socket file exists and readable

# 4. Agent Logs Clean
pm2 logs lighth-agent --lines 20
# Expected: No error messages in recent logs
```

## Step 5.2: Create Test Account & Login

```bash
# Using the backend's auth endpoint
curl -X POST https://yourdomain.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@yourdomain.com",
    "username": "admin",
    "password": "SecurePassword123!"
  }'

# Expected:
# {
#   "user": { "id": 1, "email": "admin@yourdomain.com" },
#   "token": "eyJhbGc..."
# }

# Visit https://yourdomain.com in browser
# Login with admin@yourdomain.com / SecurePassword123!
# Expected: Redirected to Dashboard A (empty server list)
```

## Step 5.3: Create First Production Server

```bash
# In Dashboard A
# Click "+ Create Server"

# Fill in:
Name: "Production Server 1"
Memory: "8 GB"
Node: "Germany Node"

# Click Create
# Expected: 
# - Loading indicator
# - Redirection to Dashboard B
# - Server appears in logs
# - Container created on Germany node
```

## Step 5.4: Test Full User Journey

```bash
# 1. DASHBOARD A: View all servers
# Expected: "Production Server 1" listed with status "provisioning" → "online"

# 2. DASHBOARD B: Click on server
# Expected: Server details loaded (name, IP, port, memory)

# 3. CONSOLE: Open terminal
# Expected: 
#   - WebSocket connects (DevTools → Network)
#   - Minecraft server logs appear
#   - No errors in browser console

# 4. POWER CONTROL: Click "Start"
# Expected:
#   - Button shows "Starting..."
#   - Status changes to "running"
#   - Console shows container logs

# 5. FILE MANAGER: Browse files
# Expected:
#   - Server directory listing loads
#   - Can navigate folders
#   - No path traversal errors

# 6. POWER CONTROL: Click "Stop"
# Expected:
#   - Server gracefully shuts down
#   - Status changes to "stopped"
#   - Container exits cleanly
```

## Step 5.5: Monitor Logs for Issues

```bash
# Keep watching logs during first hour of operation
# Terminal 1: Master Backend
pm2 logs lighth-backend

# Terminal 2: Germany Agent
ssh root@germany-vps.com
pm2 logs lighth-agent

# Terminal 3: Nginx
sudo tail -f /var/log/nginx/lighth-error.log

# Expected: Logs show requests flowing, no persistent errors
```

✅ **Go-Live Checklist Complete**

---

# 🆘 TROUBLESHOOTING REFERENCE

## Backend Won't Start

```bash
# 1. Check logs
pm2 logs lighth-backend

# 2. Check environment file
cat /var/www/lighth/backend/.env

# 3. Test database connection
DATABASE_URL="postgresql://..." node -e \
  "const { PrismaClient } = require('@prisma/client'); \
   const prisma = new PrismaClient(); \
   prisma.\$connect().then(() => console.log('✅')).catch(e => console.error(e));"

# 4. Check port 3002 is free
sudo lsof -i :3002
# If something is running, kill it: sudo kill -9 <PID>

# 5. Restart backend
pm2 restart lighth-backend
```

## Frontend Not Loading

```bash
# 1. Check Nginx error log
sudo tail -f /var/log/nginx/lighth-error.log

# 2. Verify frontend is running
pm2 list | grep lighth-frontend

# 3. Test frontend directly
curl -s http://localhost:3000/ | head -5

# 4. Check Nginx proxy configuration
sudo nginx -t

# 5. Restart Nginx
sudo systemctl restart nginx
```

## WebSocket Not Connecting

```bash
# 1. Check in browser DevTools (F12 → Network → WS)
# Look for socket.io connection

# 2. Verify backend has socket server running
ps aux | grep node | grep backend

# 3. Check backend logs for WebSocket errors
pm2 logs lighth-backend | grep -i socket

# 4. Verify JWT token in browser
# Open DevTools → Application → Local Storage
# Look for 'auth' or 'token' key

# 5. Check CORS configuration in backend
# Verify FRONTEND_URL in .env matches browser domain
```

## Agent Can't Connect

```bash
# 1. Check agent logs
ssh root@germany-vps.com
pm2 logs lighth-agent

# 2. Verify NODE_SECRET matches
# On Germany: cat .env | grep NODE_SECRET
# On Master: cat /var/www/lighth/backend/.env | grep NODE_SECRET
# They must be IDENTICAL

# 3. Test network connectivity
ping yourdomain.com
# Expected: replies (no packet loss)

# 4. Test Docker socket
node -e "require('dockerode')().ping((e,d) => console.log(e ? 'ERROR' : 'OK'))"

# 5. Restart agent
pm2 restart lighth-agent
```

## Container Won't Create

```bash
# 1. Check Germany agent logs
ssh root@germany-vps.com
pm2 logs lighth-agent | tail -50

# 2. Check Docker is running
docker ps

# 3. Verify image exists
docker images | grep minecraft
# Expected: itzg/minecraft-server listed

# 4. Pull image if missing
docker pull itzg/minecraft-server:latest

# 5. Check disk space
df -h /
# Need at least 5GB free

# 6. Check Docker daemon logs
journalctl -u docker -n 50
```

## SSL Certificate Issues

```bash
# 1. Check certificate status
sudo certbot certificates

# 2. Verify renewal works
sudo certbot renew --dry-run

# 3. Check certificate files
ls -la /etc/letsencrypt/live/yourdomain.com/

# 4. Update Nginx config with correct paths
# Edit /etc/nginx/sites-available/lighth
# Verify paths match your certificate location
# Run: sudo nginx -t
# Run: sudo systemctl reload nginx

# 5. Renew immediately if close to expiration
sudo certbot renew --force-renewal
```

---

## EMERGENCY RESTART SEQUENCE

**If everything breaks:**

```bash
# 1. Restart all services on Master VPS
sudo systemctl restart postgresql
sudo systemctl restart nginx
pm2 restart all

# 2. Restart agent on Germany
ssh root@germany-vps.com
pm2 restart all

# 3. Check status
pm2 list
# All should show "online"

# 4. Test connectivity
curl -s https://yourdomain.com/api/health
# Expected: {"status":"ok"}

# 5. Check logs
pm2 logs lighth-backend
# Expected: No new errors
```

---

# 📋 MASTER CHECKLIST FOR PRODUCTION GO-LIVE

Copy this checklist and mark items as complete:

```
PHASE 1: CORE INFRASTRUCTURE
─────────────────────────────
☐ PostgreSQL started and enabled
☐ Database 'lighth_production' created
☐ Prisma schema pushed with 'npx prisma db push'
☐ Backend .env file created with all variables
☐ Backend dependencies installed (npm ci)
☐ PM2 installed globally
☐ Backend started with PM2
☐ Backend health check passing (curl localhost:3002/api/health)
☐ Frontend built (npm run build)
☐ Nginx installed and configured
☐ SSL certificate obtained via Certbot
☐ Nginx reloaded and verified (sudo nginx -t)
☐ Frontend started with PM2
☐ Frontend health check passing (curl https://yourdomain.com/)

PHASE 2: REMOTE AGENT
─────────────────────
☐ SSH access to Germany node verified
☐ Docker installed and working (docker ps)
☐ Agent .env file created with NODE_SECRET matching Master
☐ Agent dependencies installed (npm ci)
☐ PM2 startup hook configured
☐ Agent started with PM2
☐ Docker socket accessible to agent process

PHASE 3: FIRST RUN TESTS
────────────────────────
☐ Master and agent logs checked for connection errors
☐ Germany node registered in backend
☐ Test account created
☐ Login successful
☐ First server created on Germany node
☐ WebSocket console connected successfully
☐ Container running on Germany node (docker ps)
☐ Server power control working (start/stop)

PHASE 4: AUTO-RESTART
─────────────────────
☐ PM2 saved (pm2 save) on Master
☐ PM2 saved (pm2 save) on Germany
☐ PM2 startup hook enabled (sudo systemctl status pm2-$USER)
☐ PostgreSQL auto-start enabled (sudo systemctl enable postgresql)
☐ Nginx auto-start enabled (sudo systemctl enable nginx)
☐ SSL renewal timer active (sudo systemctl status certbot.timer)
☐ Full reboot test completed successfully
☐ All services came up after reboot without intervention

PHASE 5: PRODUCTION GO-LIVE
────────────────────────────
☐ All health checks passing (see Phase 5.1)
☐ Master VPS has free disk space (df -h)
☐ Germany node has free disk space
☐ Backups configured (if needed)
☐ Monitoring/alerting configured (optional but recommended)
☐ Team notified of go-live
☐ First users can access https://yourdomain.com
☐ Users can create servers
☐ Console connections working
☐ All logs being monitored for first 24 hours

COMPLETED: All items above checked ✅
STATUS: ✅ PRODUCTION LIVE
```

---

## 🎉 YOU'RE LIVE!

Your LightNode system is now running in production. 

**What to do now:**

1. ✅ Monitor logs for first 24 hours
2. ✅ Test from different IP addresses
3. ✅ Gather user feedback
4. ✅ Plan v1.1 enhancements
5. ✅ Set up automated backups
6. ✅ Configure monitoring/alerting

---

**Generated:** January 23, 2026  
**Status:** Ready for launch  
**Confidence:** 99%  
**Next Step:** Execute Phase 1 starting with database initialization

