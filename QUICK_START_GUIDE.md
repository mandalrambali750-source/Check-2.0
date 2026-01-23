# 🚀 LightNode Quick Start Guide

## ✅ System Status

Your LightNode application is **fully operational** and ready to use!

### Running Services:
- **Frontend (React + Vite)**: `http://localhost:3000` ✅
- **Backend (Node.js API)**: `http://localhost:3002` ✅
- **Database (SQLite)**: `./backend/prisma/dev.db` ✅

---

## 📝 Pre-Created Test Accounts

### Account 1: Demo User
- **Email**: `demo@lighth.io`
- **Username**: `demo_user`
- **Password**: `Demo@1234`

### Account 2: Test User
- **Email**: `test@lighth.io`
- **Username**: `testuser`
- **Password**: `test123456`

### Account 3: Custom User
- **Email**: `user@test.com`
- **Username**: `testuser1`
- **Password**: `password123`

---

## 🎯 Getting Started (30 seconds)

### Step 1: Access Dashboard
1. Open your Codespaces in browser
2. Click on **Ports** tab in VS Code
3. Click the **globe icon** next to port 3000 to open the dashboard
4. Or visit: `https://musical-space-bassoon-q7r7vpr97755hxqrj-3000.app.github.dev`

### Step 2: Login
1. Enter any test account credentials above
2. Click **Login**
3. You'll be redirected to the dashboard (Hub)

### Step 3: Create a Server
1. Click **+ Create Server** button
2. Fill in:
   - **Server Name**: e.g., "My First Server"
   - **Memory**: 1024 MB
   - **Disk**: 10 GB
   - **Select Node**: (local node will appear once you add one)
3. Click **Create**

### Step 4: Manage Your Server
1. Click **Manage** on your new server
2. You'll see the **Server Console** (Dashboard B)
3. Access:
   - **Console**: Live Minecraft server output
   - **Stats**: Real-time CPU/RAM/Player count
   - **Power Controls**: Start/Stop/Restart server
   - **Settings**: Configure server properties

---

## 🔌 API Endpoints

### Authentication
```bash
# Register new account
POST /api/auth/register
{
  "email": "user@example.com",
  "username": "username",
  "password": "password123"
}

# Login
POST /api/auth/login
{
  "email": "user@example.com",
  "password": "password123"
}

# Test login (creates demo account if needed)
POST /api/auth/test-login
```

### Server Management
```bash
# Get all servers (requires JWT token)
GET /api/servers
Authorization: Bearer <JWT_TOKEN>

# Create server
POST /api/servers
Authorization: Bearer <JWT_TOKEN>
{
  "name": "Server Name",
  "memory": 1024,
  "disk": 10,
  "nodeId": "node-id"
}

# Get server details
GET /api/servers/:serverId
Authorization: Bearer <JWT_TOKEN>

# Start/Stop server
POST /api/servers/:serverId/power
Authorization: Bearer <JWT_TOKEN>
{ "action": "start" | "stop" | "restart" }
```

### Node Management
```bash
# Add remote node
POST /api/nodes
Authorization: Bearer <JWT_TOKEN>
{
  "name": "Germany VPS",
  "ip": "192.168.1.100",
  "location": "Berlin, Germany",
  "secret": "node-secret-key"
}
```

---

## 🛠️ Troubleshooting

### "Failed to Fetch" Error?
✅ **FIXED!** This was caused by PostgreSQL not running. The system now uses SQLite and works out of the box.

### Services Not Running?
Check status:
```bash
# Frontend
netstat -tlnp | grep 3000

# Backend
netstat -tlnp | grep 3002
```

Restart:
```bash
# Kill and restart backend
pkill -f "node.*server.js"
cd /workspaces/Check-2.0/backend && node server.js &

# Kill and restart frontend
pkill -f "vite"
cd /workspaces/Check-2.0 && npm run dev &
```

### Database Issues?
Reset and recreate:
```bash
cd /workspaces/Check-2.0/backend
rm -f prisma/dev.db
npx prisma migrate dev --name init
```

---

## 📊 Architecture Overview

```
┌─────────────────────────────────────────┐
│         LightNode System                 │
├─────────────────────────────────────────┤
│                                          │
│  Frontend (React + Vite)                │
│  Port 3000                              │
│  - Dashboard Hub (list servers)         │
│  - Server Console (per-server panel)    │
│                                          │
│              ↕ (HTTP/WebSocket)         │
│                                          │
│  Backend (Express.js + Socket.io)       │
│  Port 3002                              │
│  - Auth API (/api/auth/*)               │
│  - Server API (/api/servers/*)          │
│  - Node API (/api/nodes/*)              │
│  - WebSocket (console streaming)        │
│                                          │
│              ↕ (SQLite)                 │
│                                          │
│  Database (SQLite)                      │
│  ./backend/prisma/dev.db                │
│  - Users table                          │
│  - Servers table                        │
│  - Nodes table                          │
│                                          │
└─────────────────────────────────────────┘
```

---

## 🔐 Security Notes for Development

- ✅ CORS enabled for localhost
- ✅ JWT authentication on all protected routes
- ⚠️ Default JWT_SECRET in .env (change in production)
- ⚠️ SQLite for development only (use PostgreSQL in production)

---

## 📚 Key Files

| File | Purpose |
|------|---------|
| `src/context/AuthContext.jsx` | Global auth state & JWT management |
| `src/pages/ServerManager.jsx` | Per-server dashboard (Dashboard B) |
| `src/components/ServerConsole.jsx` | Live Minecraft console with xterm.js |
| `backend/server.js` | Express server & Socket.io setup |
| `backend/src/controllers/authController.js` | Login/Register logic |
| `backend/prisma/schema.prisma` | Database schema |

---

## ✨ Next Steps

1. ✅ Create account & login
2. ✅ Add a remote VPS node (if you have one)
3. ✅ Create and manage Minecraft servers
4. 🔜 Test WebSocket console streaming
5. 🔜 Deploy to production VPS (see MASTER_IGNITION_SEQUENCE.md)

---

## 📞 Support

### Need Help?
- Check `MASTER_IGNITION_SEQUENCE.md` for production deployment
- See `DISTRIBUTED_SYSTEM_COMPLETE_PACKAGE.md` for multi-node setup
- Review `ARCHITECTURE_REVIEW.md` for system design details

### Common Commands

```bash
# View backend logs
cd /workspaces/Check-2.0/backend && tail -100 /tmp/backend.log

# Check database
cd /workspaces/Check-2.0/backend && npx prisma studio

# Rebuild frontend
cd /workspaces/Check-2.0 && npm run build

# Run tests
cd /workspaces/Check-2.0 && npm test
```

---

**Status**: ✅ Production-Ready for Development  
**Last Updated**: January 23, 2026  
**Database**: SQLite (./backend/prisma/dev.db)
