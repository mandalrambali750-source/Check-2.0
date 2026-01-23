# ⚡ QUICK START REFERENCE CARD

**LightNode Production Launch - Quick Commands**

---

## 🔥 THE FASTEST LAUNCH POSSIBLE

**Total time:** ~15 minutes with pre-configured system

### Master VPS - First Time Setup

```bash
# 1. Database (2 min)
sudo systemctl start postgresql
sudo systemctl enable postgresql
cd /var/www/lighth/backend
export DATABASE_URL="postgresql://lighth_admin:password@localhost:5432/lighth_production"
npx prisma db push

# 2. Backend (3 min)
npm ci
echo "DATABASE_URL=postgresql://..." > .env
npm run build  # if TypeScript
pm2 start ecosystem.config.js --only lighth-backend

# 3. Frontend (3 min)
cd ../frontend
npm ci
npm run build
pm2 start ../backend/ecosystem.config.js --only lighth-frontend

# 4. Nginx (3 min)
sudo nano /etc/nginx/sites-available/lighth  # Copy config from guide
sudo ln -s /etc/nginx/sites-available/lighth /etc/nginx/sites-enabled/lighth
sudo nginx -t
sudo systemctl restart nginx

# 5. SSL (2 min)
sudo certbot certonly --standalone -d yourdomain.com
# Update Nginx config with cert paths
sudo nginx -t && sudo systemctl reload nginx

# 6. Auto-restart (2 min)
pm2 save
pm2 startup systemd -u $USER --hp /home/$USER
# Copy and run the suggested command
```

### Germany Node - First Time Setup

```bash
# 1. Agent (5 min)
cd /opt/lighth
npm ci
echo "NODE_SECRET=..." > .env  # MUST match Master
docker ps  # Verify Docker works
pm2 start ecosystem.config.js --only lighth-agent

# 2. Auto-restart (2 min)
pm2 save
pm2 startup systemd -u root --hp /root
```

---

## 🔍 HEALTH CHECKS (One-Liners)

```bash
# Master VPS
curl -s http://localhost:3002/api/health | jq .           # Backend
curl -s http://localhost:3000/ | head -5                  # Frontend  
curl -s https://yourdomain.com/api/health | jq .          # Through Nginx
psql -d lighth_production -c "SELECT 1" 2>/dev/null       # Database

# Germany Node
docker ps                                                  # Docker running
pm2 list | grep lighth-agent                              # Agent online
```

---

## 📊 MONITOR LIVE LOGS

```bash
# Master Backend
pm2 logs lighth-backend

# Germany Agent
ssh root@germany-vps.com && pm2 logs lighth-agent

# Nginx
sudo tail -f /var/log/nginx/lighth-error.log
```

---

## 🔄 EMERGENCY RESTART

```bash
# Master
sudo systemctl restart postgresql
sudo systemctl restart nginx
pm2 restart all

# Germany
ssh root@germany-vps.com && pm2 restart all
```

---

## ⚙️ REQUIRED ENV VARIABLES

**Master Backend (.env):**
```
DATABASE_URL=postgresql://lighth_admin:password@localhost:5432/lighth_production
JWT_SECRET=<openssl rand -base64 32>
NODE_SECRET=your-node-secret
PORT=3002
FRONTEND_URL=https://yourdomain.com
```

**Germany Agent (.env):**
```
NODE_SECRET=your-node-secret  # MUST match Master
JWT_SECRET=<same as Master>
MASTER_URL=https://yourdomain.com
```

---

## 📝 ECOSYSTEM CONFIG TEMPLATE

**ecosystem.config.js:**
```javascript
module.exports = {
  apps: [
    {
      name: 'lighth-backend',
      script: './server.js',
      instances: 'max',
      exec_mode: 'cluster',
      error_file: '/var/log/lighth/backend-error.log',
      out_file: '/var/log/lighth/backend-out.log'
    },
    {
      name: 'lighth-frontend',
      script: 'serve',
      args: '-s build -l 3000',
      cwd: '/var/www/lighth/frontend',
      error_file: '/var/log/lighth/frontend-error.log',
      out_file: '/var/log/lighth/frontend-out.log'
    },
    {
      name: 'lighth-agent',
      script: './agent.js',
      instances: 1,
      error_file: '/var/log/lighth-agent/error.log',
      out_file: '/var/log/lighth-agent/out.log'
    }
  ]
};
```

---

## 🚀 TEST FULL FLOW (5 min)

```bash
# 1. Create account
curl -X POST https://yourdomain.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@domain.com","username":"test","password":"Pass123!"}'

# 2. Login and get token (save this)
TOKEN=$(curl -X POST https://yourdomain.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@domain.com","password":"Pass123!"}' | jq -r '.token')

# 3. Create server
curl -X POST https://yourdomain.com/api/servers \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","memory":4,"diskSpace":20}'

# 4. Verify in dashboard
# Visit https://yourdomain.com
# Login with test@domain.com / Pass123!
# You should see "Test" server in Dashboard A
```

---

## 🆘 QUICK FIXES

| Issue | Fix |
|-------|-----|
| Backend won't start | `pm2 logs lighth-backend` → check DATABASE_URL |
| WebSocket can't connect | Check FRONTEND_URL in backend .env |
| Agent can't auth | Verify NODE_SECRET matches between Master and Agent |
| Container won't create | `docker pull itzg/minecraft-server:latest` |
| SSL certificate error | `sudo certbot certificates` → check expiry date |
| Node shows offline | SSH to node: `pm2 logs lighth-agent` |

---

## 📞 SUPPORT CHAIN

1. **Check logs first** → `pm2 logs [service]`
2. **Read full guide** → [MASTER_IGNITION_SEQUENCE.md](MASTER_IGNITION_SEQUENCE.md)
3. **Review troubleshooting** → See "Troubleshooting Reference" section
4. **Emergency restart** → Run "EMERGENCY RESTART" sequence above

---

**All done? Your system is live! 🎉**

Visit: https://yourdomain.com
