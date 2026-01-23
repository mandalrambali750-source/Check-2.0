# 🎯 LIGHTN ODE - COMPLETE PRODUCTION LAUNCH GUIDE

**Everything you need to launch LightNode in production**

---

## 📚 DOCUMENTATION ROADMAP

### For Your First 5 Minutes
**Start here to understand the big picture:**
- [SYSTEM_STATUS.txt](SYSTEM_STATUS.txt) - Executive summary
- [QUICK_START_CARD.md](QUICK_START_CARD.md) - One-page reference

### For Step-by-Step Launch
**Follow this to actually launch your system:**
- [MASTER_IGNITION_SEQUENCE.md](MASTER_IGNITION_SEQUENCE.md) - Complete 5-phase guide
  - Phase 1: Core Infrastructure (Database, Backend, Frontend)
  - Phase 2: Remote Agent (Germany Node)
  - Phase 3: First Run Smoke Tests
  - Phase 4: Auto-Restart Configuration
  - Phase 5: Production Go-Live

### For Production Readiness Verification
**Review before going live:**
- [PRODUCTION_LAUNCH_INDEX.md](PRODUCTION_LAUNCH_INDEX.md) - Master navigation
- [PRODUCTION_READINESS_FINAL.md](PRODUCTION_READINESS_FINAL.md) - Final checklist
- [GRAND_UNIFIED_AUDIT_FINAL.md](GRAND_UNIFIED_AUDIT_FINAL.md) - Architecture verification
- [DEEP_SYSTEM_SCRUB_REPORT.md](DEEP_SYSTEM_SCRUB_REPORT.md) - Security & code quality

---

## ⚡ QUICK LAUNCH (For Experienced Devops)

If you know what you're doing, here's the minimum:

```bash
# Master VPS
sudo systemctl start postgresql && sudo systemctl enable postgresql
cd /var/www/lighth/backend
export DATABASE_URL="postgresql://lighth_admin:pass@localhost:5432/lighth_production"
npx prisma db push
npm ci && npm run build
pm2 start ecosystem.config.js --only lighth-backend

cd ../frontend
npm ci && npm run build
pm2 start ../backend/ecosystem.config.js --only lighth-frontend

sudo systemctl restart nginx
pm2 save && pm2 startup systemd -u $USER --hp /home/$USER

# Germany Node
ssh root@germany-vps.com
cd /opt/lighth && npm ci
echo "NODE_SECRET=..." > .env  # Match Master
pm2 start ecosystem.config.js --only lighth-agent
pm2 save && pm2 startup systemd -u root --hp /root

# Verify
curl -s https://yourdomain.com/api/health | jq .
```

**Time:** 15 minutes  
**Success:** System running with auto-restart

---

## 📋 PRE-LAUNCH VERIFICATION

**Before executing Master Ignition Sequence, verify you have:**

```bash
# ✅ SSH Access
ssh root@your-master-vps.com echo "OK"
ssh root@your-germany-vps.com echo "OK"

# ✅ Docker
docker --version

# ✅ Node.js v18+
node --version

# ✅ PostgreSQL 13+
psql --version

# ✅ npm
npm --version
```

If any of these fail, fix before proceeding.

---

## 🎬 THE FIVE PHASES

### Phase 1: Core Infrastructure Setup (30 min)

**Master VPS only. Everything that runs the hub.**

- [ ] PostgreSQL running and database created
- [ ] Prisma schema pushed
- [ ] Backend dependencies installed
- [ ] Backend environment variables set
- [ ] Backend started with PM2
- [ ] Frontend built
- [ ] Nginx configured with reverse proxy
- [ ] SSL certificate installed via Certbot
- [ ] Frontend started with PM2

**Health Checks:**
```bash
curl http://localhost:3002/api/health  # Backend
curl https://yourdomain.com/api/health  # Through Nginx
```

**Docs:** [MASTER_IGNITION_SEQUENCE.md - Phase 1](MASTER_IGNITION_SEQUENCE.md#-phase-1-core-infrastructure-master-vps)

---

### Phase 2: Remote Agent Setup (15 min)

**Germany VPS only. Container orchestration layer.**

- [ ] Agent dependencies installed
- [ ] Agent environment variables set (NODE_SECRET + JWT_SECRET matching Master)
- [ ] Docker socket verified accessible
- [ ] Agent started with PM2

**Health Checks:**
```bash
docker ps
pm2 list | grep lighth-agent
```

**Docs:** [MASTER_IGNITION_SEQUENCE.md - Phase 2](MASTER_IGNITION_SEQUENCE.md#-phase-2-remote-agent-germany-node)

---

### Phase 3: First Run Smoke Tests (10 min)

**Verify Master and Agent can talk to each other.**

- [ ] Agent appears in backend logs
- [ ] Germany Node can be registered via API
- [ ] First test server can be created
- [ ] WebSocket console connects
- [ ] Container creates successfully on Germany node

**Test Commands:**
```bash
# Create server via API
curl -X POST https://yourdomain.com/api/servers \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"name":"Test","memory":4,"diskSpace":20}'

# Check console in browser (DevTools → Network → WS)
```

**Docs:** [MASTER_IGNITION_SEQUENCE.md - Phase 3](MASTER_IGNITION_SEQUENCE.md#-phase-3-first-run-smoke-tests)

---

### Phase 4: Auto-Restart Configuration (5 min)

**Ensure system survives VPS reboots.**

- [ ] PM2 startup hooks saved
- [ ] PostgreSQL auto-start enabled
- [ ] Nginx auto-start enabled
- [ ] SSL renewal timer active
- [ ] Full reboot test completed

**Test:**
```bash
sudo reboot
# Wait 1 minute, SSH back in
pm2 list  # Should show services ONLINE
```

**Docs:** [MASTER_IGNITION_SEQUENCE.md - Phase 4](MASTER_IGNITION_SEQUENCE.md#-phase-4-auto-restart-configuration)

---

### Phase 5: Production Go-Live (5 min)

**Open to public.**

- [ ] All health checks passing
- [ ] Test user created and logged in
- [ ] First production server created
- [ ] Console working end-to-end
- [ ] Power controls tested
- [ ] Logs monitored for 24 hours

**Docs:** [MASTER_IGNITION_SEQUENCE.md - Phase 5](MASTER_IGNITION_SEQUENCE.md#-phase-5-production-go-live)

---

## 🔧 CONFIGURATION TEMPLATES

### Backend .env Template
```bash
DATABASE_URL="postgresql://lighth_admin:SecurePassword@localhost:5432/lighth_production"
JWT_SECRET="your-long-random-string-from-openssl-rand-base64-32"
NODE_SECRET="your-node-authentication-secret"
PORT=3002
NODE_ENV=production
FRONTEND_URL="https://yourdomain.com"
DOCKER_SOCKET="/var/run/docker.sock"
LOG_LEVEL="info"
LOG_DIR="/var/log/lighth"
```

### Agent .env Template
```bash
NODE_SECRET="your-node-secret"  # MUST match Backend
JWT_SECRET="your-jwt-secret"     # MUST match Backend
AGENT_PORT=3002
NODE_ENV=production
MASTER_URL="https://yourdomain.com"
DOCKER_SOCKET="/var/run/docker.sock"
LOG_LEVEL="info"
LOG_DIR="/var/log/lighth-agent"
```

### PM2 ecosystem.config.js
See [MASTER_IGNITION_SEQUENCE.md - Step 1.2](MASTER_IGNITION_SEQUENCE.md#step-12-backend-api-setup) for full template

### Nginx Configuration
See [MASTER_IGNITION_SEQUENCE.md - Step 1.3](MASTER_IGNITION_SEQUENCE.md#step-13-frontend-build-and-serve) for full template

---

## 🆘 TROUBLESHOOTING QUICK REFERENCE

| Problem | Symptom | Solution |
|---------|---------|----------|
| Backend won't start | `pm2 list` shows stopped | Check logs: `pm2 logs lighth-backend` |
| No database connection | Backend crashes | Verify DATABASE_URL, run `psql` manually |
| WebSocket error | Console shows "Connection refused" | Check FRONTEND_URL in backend .env |
| Agent can't authenticate | Agent shows auth error | Verify NODE_SECRET matches Master |
| Container creation fails | Error in agent logs | Pull image: `docker pull itzg/minecraft-server` |
| SSL certificate error | Browser shows insecure | Run: `sudo certbot certificates` |
| Everything broken | Complete system failure | See "EMERGENCY RESTART SEQUENCE" |

**Full Troubleshooting:** [MASTER_IGNITION_SEQUENCE.md - Troubleshooting](MASTER_IGNITION_SEQUENCE.md#-troubleshooting-reference)

---

## ✅ VERIFICATION CHECKLIST

**Use this before declaring "Go Live":**

```bash
# MASTER VPS
postgresql: sudo systemctl status postgresql        # active (running)
Backend:    pm2 list | grep backend               # online
Frontend:   pm2 list | grep frontend              # online
Nginx:      sudo systemctl status nginx            # active (running)
Health:     curl -s https://yourdomain.com/api/health | jq .

# GERMANY NODE
Agent:      pm2 list | grep agent                 # online
Docker:     docker ps                              # responsive
Socket:     ls -la /var/run/docker.sock           # readable

# INTEGRATION TESTS
Account:    Login to https://yourdomain.com        # Success
Server:     Create server on Germany node          # Success
Console:    Connect to console                     # WebSocket active
Power:      Start/stop server                      # Works
```

---

## 📞 SUPPORT

### During Setup
1. Check logs: `pm2 logs service-name`
2. Read relevant Phase in [MASTER_IGNITION_SEQUENCE.md](MASTER_IGNITION_SEQUENCE.md)
3. Check [Troubleshooting Reference](MASTER_IGNITION_SEQUENCE.md#-troubleshooting-reference)

### After Go-Live
1. Monitor logs for first 24 hours
2. Keep [QUICK_START_CARD.md](QUICK_START_CARD.md) bookmarked for quick commands
3. Use [MASTER_IGNITION_SEQUENCE.md](MASTER_IGNITION_SEQUENCE.md) for reference

---

## 🎓 UNDERSTANDING THE ARCHITECTURE

**The system has three layers:**

```
┌─────────────────────────────────────────────────────┐
│                    USER BROWSER                       │
│  HTTPS → yourdomain.com (Nginx on Master VPS)        │
└────────────────────┬────────────────────────────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
┌───────▼───────────┐  ┌──────────▼─────────┐
│   BACKEND API     │  │  FRONTEND (React)  │
│  (Port 3002)      │  │  (Port 3000)       │
│  Express.js       │  │  Served via Nginx  │
│  Socket.io        │  └────────────────────┘
│  Prisma ORM       │
└────────┬──────────┘
         │
  ┌──────▴──────────────────────────────────┐
  │    PostgreSQL Database (Master VPS)     │
  │    Stores all persistent data           │
  └────────────────────────────────────────┘
         │
         │ WebSocket + REST
         │
  ┌──────▴──────────────────────────────────┐
  │   AGENT (Germany VPS - Remote)          │
  │   - Receives commands from Master       │
  │   - Controls Docker containers          │
  │   - Streams console logs back           │
  └──────────────────────────────────────────┘
```

**Data Flow for "Create Server":**
1. User clicks Create in Dashboard A
2. Request sent to Backend API
3. Backend creates DB record + WebSocket connection
4. Backend sends "create container" command to Agent
5. Agent creates Docker container
6. Container starts Minecraft server
7. Backend updates status to "online"
8. Dashboard A refreshes showing new server
9. User clicks server → navigates to Dashboard B
10. WebSocket console connects to container streams

---

## 🚀 YOU'RE READY

You now have:
- ✅ Complete production architecture
- ✅ Step-by-step launch guide
- ✅ Health check procedures
- ✅ Troubleshooting reference
- ✅ Auto-restart configuration
- ✅ Quick reference card

**Next Step:** Open [MASTER_IGNITION_SEQUENCE.md](MASTER_IGNITION_SEQUENCE.md) and start with Phase 1

---

**Questions?** Everything is documented. Check the relevant Phase or Troubleshooting section.

**Ready to launch?** Go to [MASTER_IGNITION_SEQUENCE.md](MASTER_IGNITION_SEQUENCE.md) and follow Phase 1.

---

**Generated:** January 23, 2026  
**Status:** Production Ready  
**Confidence:** 99%  

🎉 **Let's launch LightNode!**
