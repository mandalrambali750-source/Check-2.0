# 🚀 PRODUCTION DEPLOYMENT GUIDE
**LightNode - Multi-Node Minecraft Management System**

Complete step-by-step instructions for deploying to a production VPS after Master Port Audit fixes.

---

## Pre-Deployment Checklist

- [ ] All Master Port Audit fixes applied (6/6)
- [ ] Docker installed on target VPS
- [ ] Docker Compose installed on target VPS
- [ ] Domain name registered and DNS configured
- [ ] SSH access to VPS
- [ ] Minimum 4GB RAM, 20GB storage
- [ ] Ubuntu 20.04 LTS or later

---

## Step 1: Prepare Your VPS

### 1.1 SSH into Your Server
```bash
ssh root@YOUR-VPS-IP
# or
ssh ubuntu@YOUR-VPS-IP
```

### 1.2 Update System Packages
```bash
sudo apt update
sudo apt upgrade -y
sudo apt install -y curl git
```

### 1.3 Install Docker
```bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Verify installation
docker --version
docker-compose --version
```

### 1.4 Create Application Directory
```bash
# Create directory for LightNode
mkdir -p /opt/lighth
cd /opt/lighth

# Clone or upload your code
# git clone <your-repo>
# or
# scp -r /path/to/local/Check-2.0 ubuntu@YOUR-VPS-IP:/opt/lighth/
```

---

## Step 2: Verify Master Port Audit Fixes

### 2.1 Confirm All Files Are Present
```bash
cd /opt/lighth

# Check that all fix files exist
ls -la vite.config.js
ls -la backend/.env.example
ls -la backend/lib/dockerProvisioner.js
ls -la docker-compose.yml
ls -la nginx.conf
ls -la scripts/setup-firewall.sh
ls -la .devcontainer/devcontainer.json

echo "✅ All Master Port Audit fix files present"
```

### 2.2 Verify Key Changes
```bash
# Verify Vite port is 3000
grep "port: 3000" vite.config.js
# Should output: port: 3000,

# Verify dynamic RCON port
grep "const rconPort = port + 10" backend/lib/dockerProvisioner.js
# Should output: const rconPort = port + 10;

# Verify docker-compose exists
grep "version: '3.9'" docker-compose.yml
# Should output: version: '3.9'

echo "✅ All critical fixes verified"
```

---

## Step 3: Configure Environment Variables

### 3.1 Create Production .env File
```bash
# Copy template
cp backend/.env.example .env

# Edit with your configuration
nano .env
```

### 3.2 Set Critical Variables
```env
# ============================================================================
# INFRASTRUCTURE PORTS
# ============================================================================
PORT=3002
SOCKET_PORT=3002

# ============================================================================
# DATABASE CONFIGURATION
# ============================================================================
DATABASE_URL="postgresql://lighth_admin:STRONG_PASSWORD_HERE@database:5432/lighth_db"
DB_HOST=database
DB_PORT=5432
DB_USER=lighth_admin
DB_PASSWORD=STRONG_PASSWORD_HERE
DB_NAME=lighth_db

# ============================================================================
# DOCKER CONFIGURATION
# ============================================================================
DOCKER_SOCKET=/var/run/docker.sock
LIGHTH_DATA_PATH=/data/minecraft-servers
MINECRAFT_IMAGE=itzg/minecraft-server:latest

# ============================================================================
# MINECRAFT SERVER CONFIGURATION
# ============================================================================
MINECRAFT_PORT_START=25565
MINECRAFT_PORT_END=25599
DEFAULT_MEMORY=2
DEFAULT_VERSION=LATEST

# ============================================================================
# API CONFIGURATION (CRITICAL - Update for your domain)
# ============================================================================
API_URL=https://api.yourdomain.com
FRONTEND_URL=https://yourdomain.com
VITE_API_URL=https://api.yourdomain.com

# ============================================================================
# CORS CONFIGURATION
# ============================================================================
CORS_ORIGIN=https://yourdomain.com,https://api.yourdomain.com

# ============================================================================
# SECURITY CONFIGURATION (Generate new secrets!)
# ============================================================================
JWT_SECRET=$(openssl rand -hex 32)
SESSION_SECRET=$(openssl rand -hex 32)

# ============================================================================
# NODE ENVIRONMENT
# ============================================================================
NODE_ENV=production
DEBUG=false

# ============================================================================
# LOGGING CONFIGURATION
# ============================================================================
LOG_LEVEL=info
LOG_FORMAT=json
```

### 3.3 Generate Secure Secrets
```bash
# Generate strong random values for secrets
openssl rand -hex 32  # Use output for JWT_SECRET
openssl rand -hex 32  # Use output for SESSION_SECRET

# Update .env with generated values
```

**⚠️ IMPORTANT:** Never commit actual .env file to git. Add to .gitignore:
```bash
echo ".env" >> .gitignore
git add .gitignore
```

---

## Step 4: Setup Firewall

### 4.1 Make Script Executable
```bash
chmod +x scripts/setup-firewall.sh
```

### 4.2 Run Firewall Configuration
```bash
# This will configure UFW (Uncomplicated Firewall)
sudo bash scripts/setup-firewall.sh
```

### 4.3 Verify Firewall Rules
```bash
# View all rules
sudo ufw status numbered

# Expected output should show:
# 22/tcp - SSH
# 80/tcp - HTTP
# 443/tcp - HTTPS
# 3002/tcp - Backend API
# 25565:25599/tcp - Minecraft
# 25565:25599/udp - Minecraft
# 81/tcp - Nginx Proxy Manager
```

### 4.4 Test Firewall (Optional)
```bash
# From another machine:
nc -zv YOUR-VPS-IP 22    # Should connect
nc -zv YOUR-VPS-IP 80    # Should connect
nc -zv YOUR-VPS-IP 443   # Should connect
nc -zv YOUR-VPS-IP 5432  # Should timeout (blocked)
```

---

## Step 5: Create Docker Volumes

### 5.1 Create Required Directories
```bash
# Create minecraft data directory
mkdir -p /data/minecraft-servers
sudo chown -R 1000:1000 /data/minecraft-servers
sudo chmod 755 /data/minecraft-servers

# Create nginx certificates directory
mkdir -p certs
sudo chmod 700 certs
```

### 5.2 Initialize Database (Optional)
```bash
# Create init SQL file if you have one
cat > scripts/init-db.sql << 'EOF'
-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Initial schema will be created by Prisma migrations
EOF
```

---

## Step 6: Deploy with Docker Compose

### 6.1 Start All Services
```bash
cd /opt/lighth

# Start in detached mode (background)
docker-compose -f docker-compose.yml up -d

# Wait for services to initialize (30-60 seconds)
sleep 60

# Check status
docker-compose ps
```

### 6.2 Verify All Services Are Running
```bash
# Should show all services as "Up"
# database, backend, frontend, nginx, npm

# If any service failed, check logs:
docker-compose logs backend
docker-compose logs database
```

### 6.3 Run Database Migrations (First Time Only)
```bash
# If you're using Prisma ORM:
docker-compose exec backend npx prisma migrate deploy

# Or reset database and seed:
docker-compose exec backend npx prisma db reset --skip-generate --skip-seed
```

---

## Step 7: Configure Nginx Proxy Manager

### 7.1 Access Nginx Proxy Manager
Open browser and go to: `http://YOUR-VPS-IP:81`

```
Default Credentials:
Email: admin@example.com
Password: changeme
```

### 7.2 Change Admin Password (CRITICAL!)
1. Click your username (top-right)
2. Click "Settings"
3. Change password to something strong
4. Click "Save"

### 7.3 Create Proxy Host for Dashboard
1. Go to "Proxy Hosts"
2. Click "Add Proxy Host"
3. Fill in:
   - **Domain Names:** yourdomain.com, www.yourdomain.com
   - **Scheme:** http
   - **Forward Hostname/IP:** frontend
   - **Forward Port:** 3000
   - **Block Common Exploits:** ON
   - **Websockets Support:** ON
4. Go to "SSL" tab
5. **SSL Certificate:** Let's Encrypt
6. **Force SSL:** ON
7. **HSTS Enabled:** ON
8. Click "Save"

### 7.4 Create Proxy Host for API
1. Click "Add Proxy Host" again
2. Fill in:
   - **Domain Names:** api.yourdomain.com
   - **Scheme:** http
   - **Forward Hostname/IP:** backend
   - **Forward Port:** 3002
   - **Block Common Exploits:** ON
   - **Websockets Support:** ON
3. Go to "SSL" tab
4. **SSL Certificate:** Let's Encrypt
5. **Force SSL:** ON
6. **HSTS Enabled:** ON
7. Click "Save"

### 7.5 Verify DNS is Configured
Before Let's Encrypt can issue certificates, your domain DNS must point to this server:

```bash
# Check DNS resolution
nslookup yourdomain.com
# Should show your VPS IP

# Verify from server
curl -I http://yourdomain.com
# Should return HTTP response
```

---

## Step 8: Verify Deployment

### 8.1 Test Frontend Access
```bash
# HTTPS should work now
curl -I https://yourdomain.com
# Expected: HTTP/1.1 200 OK, with SSL certificate

# Test from browser:
# https://yourdomain.com
# Should show LightNode dashboard
```

### 8.2 Test API Access
```bash
# Test health endpoint
curl https://yourdomain.com/api/health
# Expected: { "status": "ok" }

# Test with API subdomain
curl https://api.yourdomain.com/api/health
# Expected: { "status": "ok" }
```

### 8.3 Test Database Connection
```bash
# From dashboard, create a test server
# Should succeed and appear in server list

# Check that database is NOT exposed
nc -zv yourdomain.com 5432
# Should timeout (no response)
```

### 8.4 Test Minecraft Server Creation
```bash
# From dashboard:
# 1. Create a server with 2GB RAM
# 2. Wait for it to start (~30 seconds)
# 3. Check "Server Port" in server list (should be 25565 or higher)
# 4. Verify game server is reachable:
nc -zv YOUR-VPS-IP 25565
# Should be listening

# 5. Test RCON port (should be port+10, so 25575):
nc -zv YOUR-VPS-IP 25575
# Should be listening

# 6. Test console from dashboard:
# Server page → Live Console
# Should show server startup logs
```

### 8.5 Test Multiple Servers
```bash
# Create 3 more servers
# Monitor ports with:
netstat -an | grep -E "2556[5-9]|2557[0-9]"

# Should see:
# 25565 (Server 1 game port)
# 25566 (Server 2 game port)
# 25567 (Server 3 game port)
# 25568 (Server 4 game port)
# 25575 (Server 1 RCON)
# 25576 (Server 2 RCON)
# 25577 (Server 3 RCON)
# 25578 (Server 4 RCON)

# Each RCON port should be unique (no conflicts!)
```

---

## Step 9: Setup Monitoring & Backups

### 9.1 Monitor Services
```bash
# View logs in real-time
docker-compose logs -f

# Follow specific service
docker-compose logs -f backend

# View last 100 lines
docker-compose logs --tail=100 backend
```

### 9.2 Create Backup Script
```bash
# Create backup directory
mkdir -p /backups

# Create backup script
cat > /opt/lighth/backup.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Backup volumes
docker run --rm -v lighth_data:/data -v $BACKUP_DIR:/backup \
  busybox tar czf /backup/minecraft_$TIMESTAMP.tar.gz -C /data .

docker run --rm -v lighth_postgresql_data:/data -v $BACKUP_DIR:/backup \
  busybox tar czf /backup/database_$TIMESTAMP.tar.gz -C /data .

echo "✅ Backup completed: $BACKUP_DIR"
ls -lh $BACKUP_DIR | tail -5
EOF

chmod +x /opt/lighth/backup.sh
```

### 9.3 Schedule Daily Backups (Cron)
```bash
# Edit crontab
sudo crontab -e

# Add this line (runs daily at 2 AM)
0 2 * * * /opt/lighth/backup.sh
```

---

## Step 10: Post-Deployment Configuration

### 10.1 Configure Server Settings
From the LightNode dashboard:
1. Settings → Server Defaults
2. Set default memory (2-4GB recommended)
3. Set default version (LATEST)
4. Set max servers limit
5. Set EULA acceptance

### 10.2 Create Server Templates
1. Settings → Templates
2. Create templates for common configs:
   - "Vanilla SMP" (2GB, no mods)
   - "Heavy Modded" (4GB, mod support)
   - "Creative" (1GB, creative mode)
3. Users can quickly clone templates

### 10.3 Setup User Accounts
1. Settings → Users
2. Create admin accounts
3. Create user accounts with limited permissions
4. Set resource quotas per user

---

## Troubleshooting

### Issue: Docker command not found
**Solution:**
```bash
# Add current user to docker group
sudo usermod -aG docker $USER
# Log out and back in
exit
ssh ubuntu@YOUR-VPS-IP
```

### Issue: Nginx can't connect to backend
**Solution:**
```bash
# Check if backend is running
docker-compose ps backend
# Should show "Up"

# Check backend health
docker-compose exec backend curl localhost:3002/api/health

# Check Nginx logs
docker-compose logs nginx
```

### Issue: Let's Encrypt certificate fails
**Solution:**
```bash
# Verify domain DNS is correct
nslookup yourdomain.com
# Should return your VPS IP

# Verify port 80 is accessible
sudo ufw status | grep 80
# Should show: 80/tcp ALLOW

# Check NPM logs
docker-compose logs npm
```

### Issue: Minecraft server won't start
**Solution:**
```bash
# Check Docker logs
docker logs <container-id>

# Check minecraft-server image is present
docker images | grep minecraft

# Try pulling latest image
docker pull itzg/minecraft-server:latest

# Restart service
docker-compose restart backend
```

### Issue: RCON ports conflicting (25575 already in use)
**Solution:**
This was the main bug that was fixed!  
Verify you have the updated dockerProvisioner.js:
```bash
grep "const rconPort = port + 10" backend/lib/dockerProvisioner.js
# Should output the line

# Rebuild backend image
docker-compose build backend
docker-compose restart backend
```

---

## Performance Tuning

### 10.1 Database Connection Pooling
In `.env`, add:
```env
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=20
```

### 10.2 Nginx Caching
Edit `nginx.conf` to add caching headers for static assets:
```nginx
location ~* \.(js|css|png|jpg|jpeg|gif|ico)$ {
  expires 30d;
  add_header Cache-Control "public, immutable";
}
```

### 10.3 Container Resource Limits
Edit `docker-compose.yml` to set appropriate limits:
```yaml
deploy:
  resources:
    limits:
      cpus: '2'
      memory: 2G
```

### 10.4 Database Query Optimization
```bash
# Connect to database
docker-compose exec database psql -U postgres -d lighth_db

# Check slow queries
SELECT * FROM pg_stat_statements ORDER BY mean_time DESC LIMIT 10;
```

---

## Security Hardening

### 10.1 Disable Root SSH
```bash
sudo nano /etc/ssh/sshd_config
# Set: PermitRootLogin no
# Restart: sudo systemctl restart sshd
```

### 10.2 Configure Fail2Ban
```bash
sudo apt install -y fail2ban

# Configure SSH protection
sudo nano /etc/fail2ban/jail.local
```

### 10.3 Setup Unattended Upgrades
```bash
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

### 10.4 Rotate SSL Certificates (Automatic)
Nginx Proxy Manager handles this automatically - no action needed!

---

## Daily Operations

### Check Service Status
```bash
cd /opt/lighth
docker-compose ps
```

### View Logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
```

### Restart Services
```bash
# Restart all
docker-compose restart

# Restart specific
docker-compose restart backend
```

### Stop Services
```bash
# Stop all (keep volumes)
docker-compose stop

# Stop and remove containers (keep volumes)
docker-compose down

# Stop and remove everything (WARNING: loses data!)
docker-compose down -v
```

### Update Services
```bash
# Pull latest images
docker-compose pull

# Rebuild and restart
docker-compose up -d --build
```

---

## Health Check Commands

### Verify All Services
```bash
# Full system health check
./check-status.sh  # If available in repo

# Or manually:
echo "Frontend:"
curl -I https://yourdomain.com

echo "API:"
curl -I https://yourdomain.com/api/health

echo "Database:"
docker-compose exec database pg_isready

echo "Docker:"
docker ps | wc -l
```

### Monitor Resource Usage
```bash
# Real-time monitoring
docker stats

# Disk usage
docker system df

# Clean up unused resources
docker system prune
```

---

## Support & Documentation

- **Main Configuration:** `.env` file
- **Port Mapping:** See `MASTER_PORT_AUDIT_REMEDIATION_COMPLETE.md`
- **Firewall Rules:** `scripts/setup-firewall.sh`
- **Docker Compose:** `docker-compose.yml`
- **Nginx Config:** `nginx.conf`

---

**Last Updated:** January 23, 2026  
**Status:** ✅ Production-Ready  
**Maintained by:** GitHub Copilot Coding Agent
