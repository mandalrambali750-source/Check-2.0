# 🚀 LightNode Command Reference

## Quick Start Commands

### Start Services (Development)

```bash
# Terminal 1: Start Backend
cd /workspaces/Check-2.0/backend
node server.js

# Terminal 2: Start Frontend
cd /workspaces/Check-2.0
npm run dev
```

### Stop Services

```bash
# Kill backend
pkill -f "node.*server.js"

# Kill frontend
pkill -f "vite"

# Kill all node processes
pkill -9 node
```

### Restart Services

```bash
# Quick restart both
pkill -f "node.*server.js"; pkill -f "vite"; sleep 2
cd /workspaces/Check-2.0/backend && node server.js &
cd /workspaces/Check-2.0 && npm run dev &
```

---

## Database Commands

### View Database (Prisma Studio)

```bash
cd /workspaces/Check-2.0/backend
npx prisma studio
# Opens: http://localhost:5555
```

### Reset Database

```bash
cd /workspaces/Check-2.0/backend
rm -f prisma/dev.db
npx prisma migrate dev --name init
```

### Generate Prisma Client

```bash
cd /workspaces/Check-2.0/backend
npx prisma generate
```

### View Database File

```bash
ls -lh /workspaces/Check-2.0/backend/prisma/dev.db
```

---

## API Testing Commands

### Create Account

```bash
curl -X POST http://localhost:3002/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "newuser@test.com",
    "username": "newuser",
    "password": "password123"
  }'
```

### Login

```bash
curl -X POST http://localhost:3002/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "demo@lighth.io",
    "password": "Demo@1234"
  }' | jq .token
```

### Quick Test Login (Create Demo Account)

```bash
curl -X POST http://localhost:3002/api/auth/test-login \
  -H "Content-Type: application/json"
```

### Health Check

```bash
curl http://localhost:3002/api/health
```

### Check Docker Status

```bash
curl http://localhost:3002/api/auth/health/docker
```

---

## Monitoring Commands

### Check Service Status

```bash
# Check if ports are listening
netstat -tlnp | grep -E "(3000|3002)"

# Or using ss
ss -tlnp | grep -E "(3000|3002)"
```

### View Running Processes

```bash
# Frontend and Backend
ps aux | grep -E "node|vite" | grep -v grep

# More details
ps aux | grep "node server.js"
ps aux | grep "vite"
```

### Monitor Logs

```bash
# Backend logs (if started with redirection)
tail -f /tmp/backend.log

# Follow Prisma migrations
cd /workspaces/Check-2.0/backend && ls -la prisma/migrations/
```

### Check Port Usage

```bash
# See what's using port 3000
lsof -i :3000

# See what's using port 3002
lsof -i :3002
```

---

## Development Commands

### Frontend

```bash
# Start dev server
cd /workspaces/Check-2.0 && npm run dev

# Build for production
cd /workspaces/Check-2.0 && npm run build

# Preview build
cd /workspaces/Check-2.0 && npm run preview

# Run linter
cd /workspaces/Check-2.0 && npm run lint
```

### Backend

```bash
# Start server
cd /workspaces/Check-2.0/backend && node server.js

# Start with nodemon (auto-restart)
cd /workspaces/Check-2.0/backend && npx nodemon server.js

# Install dependencies
cd /workspaces/Check-2.0/backend && npm install
```

### Database

```bash
# Run migrations
cd /workspaces/Check-2.0/backend && npx prisma migrate dev

# Create migration manually
cd /workspaces/Check-2.0/backend && npx prisma migrate dev --name description

# Generate Prisma client
cd /workspaces/Check-2.0/backend && npx prisma generate
```

---

## Testing Commands

### Test API Endpoints

```bash
# Test CORS
curl -X OPTIONS -i http://localhost:3002/api/auth/login

# Test registration endpoint
curl -X POST http://localhost:3002/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","username":"testuser","password":"pass123"}'

# Test login with token extraction
TOKEN=$(curl -s -X POST http://localhost:3002/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@lighth.io","password":"Demo@1234"}' | jq -r .token)
echo "Token: $TOKEN"

# Use token in request
curl -H "Authorization: Bearer $TOKEN" http://localhost:3002/api/servers
```

### Performance Testing

```bash
# Load test API (requires Apache Bench)
ab -n 100 -c 10 http://localhost:3002/api/health

# Response time check
curl -w "@curl-format.txt" -o /dev/null -s http://localhost:3002/api/health
```

---

## File Organization

```
/workspaces/Check-2.0/
├── src/                          # Frontend source
│   ├── components/               # React components
│   ├── context/                  # Context providers
│   ├── pages/                    # Page components
│   └── App.jsx                   # Main app
├── backend/                      # Backend source
│   ├── src/
│   │   ├── routes/              # API routes
│   │   ├── controllers/         # Route handlers
│   │   ├── middleware/          # Express middleware
│   │   └── models/              # Data models
│   ├── lib/                      # Libraries
│   ├── prisma/
│   │   ├── schema.prisma        # Database schema
│   │   ├── dev.db               # SQLite database
│   │   └── migrations/          # Migration history
│   ├── server.js                # Express server entry
│   └── package.json             # Dependencies
├── .env                          # Frontend config
├── docker-compose.yml            # Production setup
└── vite.config.js                # Frontend build config
```

---

## Environment Variables

### Frontend (.env)
```
VITE_API_URL=http://localhost:3002
VITE_SOCKET_URL=http://localhost:3002
```

### Backend (.env)
```
PORT=3002
SOCKET_PORT=3002
DATABASE_URL=file:./prisma/dev.db
JWT_SECRET=your-jwt-secret-key
NODE_SECRET=your-node-secret-key
```

---

## Useful Git Commands

```bash
# Check git status
git status

# View recent commits
git log --oneline -10

# Stage changes
git add .

# Commit changes
git commit -m "Your message"

# Push to main
git push origin main

# Create new branch
git checkout -b feature/your-feature

# View branches
git branch -a
```

---

## Emergency Commands

### Reset Everything

```bash
# Kill all node processes
pkill -9 node

# Reset database
cd /workspaces/Check-2.0/backend
rm -f prisma/dev.db
npx prisma migrate dev --name init

# Clear npm cache
npm cache clean --force

# Reinstall dependencies
cd /workspaces/Check-2.0 && npm install
cd /workspaces/Check-2.0/backend && npm install
```

### Free Up Ports

```bash
# Find and kill process on port 3000
fuser -k 3000/tcp

# Find and kill process on port 3002
fuser -k 3002/tcp

# Kill all node processes
pkill -9 node
```

### Check System Resources

```bash
# Memory usage
free -h

# Disk usage
df -h

# CPU usage
top -b -n 1 | head -20

# Process memory
ps aux --sort=-%mem | head -10
```

---

## Useful Aliases (Add to ~/.bashrc)

```bash
# LightNode shortcuts
alias lighth-start='cd /workspaces/Check-2.0 && npm run dev & cd backend && node server.js &'
alias lighth-stop='pkill -9 node && echo "Services stopped"'
alias lighth-backend='cd /workspaces/Check-2.0/backend && node server.js'
alias lighth-frontend='cd /workspaces/Check-2.0 && npm run dev'
alias lighth-db='cd /workspaces/Check-2.0/backend && npx prisma studio'
alias lighth-logs='tail -f /tmp/backend.log'
alias lighth-status='netstat -tlnp | grep -E "(3000|3002)"'
```

---

## Documentation Files

```
QUICK_START_GUIDE.md              # This file
SYSTEM_STATUS_REPORT.md           # System health check
MASTER_IGNITION_SEQUENCE.md       # Production deployment
ARCHITECTURE_REVIEW.md            # System design
CODE_REVIEW.md                    # Code quality
DISTRIBUTED_SYSTEM_COMPLETE_PACKAGE.md  # Multi-node setup
```

---

**Happy Coding! 🚀**
