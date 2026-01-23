# Master Architect Implementation: Quick Start Guide

**Purpose:** Fast-track guide to implement nested routing  
**Time:** 2-3 hours  
**Difficulty:** Medium

---

## What You Need to Do

### 3-Step Summary

**Step 1: Create 3 New Files**
- `MainHubLayout.jsx` - Account-level layout
- `ServerPanelLayout.jsx` - Instance-level layout
- `ServerSidebar.jsx` - Instance-level sidebar

**Step 2: Update App.jsx**
- Replace flat routing with nested routing
- Use `<Outlet />` for nested pages

**Step 3: Simplify Components**
- Remove layout wrappers from Dashboard
- Remove layout wrappers from ServerManager

---

## File-by-File Implementation

### 1️⃣ MainHubLayout.jsx

```jsx
import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';

const MainHubLayout = () => {
  return (
    <div className="flex h-screen bg-brand.darker text-slate-100 font-sans">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-x-hidden overflow-y-auto p-6 bg-brand.darker/50">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default MainHubLayout;
```

**Save as:** `src/layouts/MainHubLayout.jsx`

---

### 2️⃣ ServerPanelLayout.jsx

```jsx
import React, { useState, useEffect } from 'react';
import { Outlet, useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import ServerSidebar from '../components/ServerSidebar';

const ServerPanelLayout = () => {
  const { serverId } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();
  
  const [server, setServer] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchServer = async () => {
      try {
        const response = await fetch(
          `${process.env.REACT_APP_API_URL || 'http://localhost:3002'}/api/servers/${serverId}`,
          { headers: { 'Authorization': `Bearer ${token}` } }
        );

        if (!response.ok) {
          toast.error('Server not found');
          navigate('/dashboard');
          return;
        }

        const data = await response.json();
        setServer(data.server);
      } catch (err) {
        console.error('[ServerPanelLayout] Error:', err);
        toast.error('Failed to load server');
        navigate('/dashboard');
      } finally {
        setLoading(false);
      }
    };

    if (serverId && token) {
      fetchServer();
    }
  }, [serverId, token, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-brand.darker">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-accent mb-4"></div>
          <p className="text-slate-400">Loading server...</p>
        </div>
      </div>
    );
  }

  if (!server) return null;

  return (
    <div className="flex h-screen bg-brand.darker text-slate-100 font-sans">
      <ServerSidebar serverId={serverId} serverName={server.name} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="bg-brand.darker border-b border-brand.border px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center gap-2 text-slate-400 hover:text-white transition"
            >
              <ChevronLeft size={20} />
              <span className="text-sm font-semibold">Back to Hub</span>
            </button>
            <div className="h-6 w-px bg-brand.border" />
            <div>
              <h2 className="text-lg font-bold">{server.name}</h2>
              <p className="text-xs text-slate-400">{server.ipAddress}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div
              className={`w-3 h-3 rounded-full ${
                server.status === 'online' ? 'bg-green-500 animate-pulse' : 'bg-red-500'
              }`}
            />
            <span className="text-sm capitalize font-semibold">{server.status}</span>
          </div>
        </div>

        <main className="flex-1 overflow-x-hidden overflow-y-auto p-6 bg-brand.darker/50">
          <div className="max-w-7xl mx-auto">
            <Outlet context={{ server, serverId }} />
          </div>
        </main>
      </div>
    </div>
  );
};

export default ServerPanelLayout;
```

**Save as:** `src/layouts/ServerPanelLayout.jsx`

---

### 3️⃣ ServerSidebar.jsx

```jsx
import React from 'react';
import { NavLink } from 'react-router-dom';
import { Terminal, FileText, Settings, HardDrive } from 'lucide-react';

const ServerSidebar = ({ serverId, serverName }) => {
  const navItems = [
    { path: `/server/${serverId}`, label: 'Console', icon: Terminal },
    { path: `/server/${serverId}/files`, label: 'Files', icon: FileText },
    { path: `/server/${serverId}/backups`, label: 'Backups', icon: HardDrive },
    { path: `/server/${serverId}/settings`, label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-brand.darker h-screen border-r border-brand.border p-4 flex flex-col">
      <div className="mb-8">
        <h3 className="text-sm font-bold text-accent uppercase tracking-wider">Server Control</h3>
        <p className="text-xs text-slate-400 mt-1 truncate">{serverName}</p>
      </div>

      <nav className="flex-1 space-y-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === `/server/${serverId}`}
              className={({ isActive }) =>
                `flex items-center space-x-3 p-3 rounded-xl transition-all ${
                  isActive
                    ? 'bg-accent text-white shadow-glow'
                    : 'text-slate-400 hover:bg-brand.card hover:text-white'
                }`
              }
            >
              <Icon size={20} />
              <span className="font-semibold">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="pt-4 border-t border-brand.border space-y-2">
        <div className="text-xs text-slate-500">
          <p className="font-semibold mb-1">Server ID</p>
          <p className="font-mono text-slate-400">{serverId}</p>
        </div>
      </div>
    </aside>
  );
};

export default ServerSidebar;
```

**Save as:** `src/components/ServerSidebar.jsx`

---

### 4️⃣ Update App.jsx

Replace entire App.jsx with:

```jsx
import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'

// Pages
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import Dashboard from './components/Dashboard'
import ServerManager from './pages/ServerManager'
import CreateServerForm from './components/CreateServerForm'

// Layouts
import MainHubLayout from './layouts/MainHubLayout'
import ServerPanelLayout from './layouts/ServerPanelLayout'

function App() {
  return (
    <AuthProvider>
      <Router>
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#1e293b',
              color: '#fff',
              border: '1px solid #334155',
              borderRadius: '0.5rem',
            }
          }}
        />
        
        <Routes>
          {/* PUBLIC ROUTES */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* STAGE 1: MAIN HUB (Account-Level) */}
          <Route 
            element={
              <ProtectedRoute>
                <MainHubLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/create-server" element={<CreateServerForm />} />
          </Route>

          {/* STAGE 2: SERVER PANEL (Instance-Level) */}
          <Route 
            path="/server/:serverId"
            element={
              <ProtectedRoute>
                <ServerPanelLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<ServerManager />} />
          </Route>

          {/* REDIRECTS */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  )
}

export default App
```

**Save as:** `src/App.jsx` (replace entire file)

---

### 5️⃣ Simplify Dashboard.jsx

Replace file with (removes layout wrapper):

```jsx
import React, { useState, useEffect } from 'react';
import CreateServerForm from './CreateServerForm';
import DeploymentSuccess from './DeploymentSuccess';
import ServerCard from './ServerCard';
import { useServerStore } from '../store/serverStore';

const Dashboard = () => {
  const [currentView, setCurrentView] = useState('servers');
  const [newServerData, setNewServerData] = useState(null);
  const { servers, fetchServers, addServer } = useServerStore();

  useEffect(() => {
    fetchServers();
  }, []);

  const handleServerCreated = (serverData) => {
    setNewServerData({
      name: serverData.name,
      ip: serverData.ipAddress || '10.0.0.5',
      port: serverData.port || 25565,
      tempPassword: serverData.tempPassword || generateTempPassword(),
      panelUrl: serverData.panelUrl || `https://panel.lighth.io/server/${serverData.id}`,
      location: serverData.location || 'US-East-1',
      memory: serverData.memory,
      uuid: serverData.uuid,
      id: serverData.id
    });
    setCurrentView('success');
    addServer(serverData);
  };

  const handleCreateAnother = () => {
    setCurrentView('form');
    setNewServerData(null);
  };

  const generateTempPassword = () => {
    const length = 16;
    const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
    let password = '';
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return password;
  };

  return (
    <>
      {currentView === 'form' ? (
        <CreateServerForm onServerCreated={handleServerCreated} />
      ) : currentView === 'success' ? (
        <DeploymentSuccess 
          serverData={newServerData}
          onCreateAnother={handleCreateAnother}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h1 className="text-3xl font-bold">My Servers</h1>
            <button 
              onClick={() => setCurrentView('form')}
              className="px-4 py-2 bg-accent hover:bg-accent/90 rounded-lg font-semibold transition"
            >
              + Create Server
            </button>
          </div>

          {servers.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {servers.map((server) => (
                <ServerCard
                  key={server.id}
                  id={server.id}
                  name={server.name}
                  ip={server.ipAddress}
                  status={server.status}
                  ram={server.memory}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-slate-400 mb-4">No servers yet. Create your first one!</p>
              <button 
                onClick={() => setCurrentView('form')}
                className="px-6 py-3 bg-accent hover:bg-accent/90 rounded-lg font-semibold transition"
              >
                Deploy First Server
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default Dashboard;
```

**Save as:** `src/components/Dashboard.jsx` (replace entire file)

---

### 6️⃣ Simplify ServerManager.jsx

```jsx
import React, { useState, useEffect } from 'react';
import { useParams, useOutletContext } from 'react-router-dom';
import ServerConsole from '../components/ServerConsole';
import ServerStats from '../components/ServerStats';
import ServerControls from '../components/ServerControls';
import FileManager from '../components/FileManager';

const ServerManager = () => {
  const { serverId } = useParams();
  const { server } = useOutletContext();
  
  const [status, setStatus] = useState('offline');
  const [consoleConnected, setConsoleConnected] = useState(false);

  useEffect(() => {
    if (server) {
      setStatus(server.status);
    }
  }, [server]);

  if (!server) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold">Live Console</h2>
            <span className={`text-xs font-bold px-3 py-1 rounded-full ${
              consoleConnected 
                ? 'bg-status.online/10 text-status.online' 
                : 'bg-status.offline/10 text-status.offline'
            }`}>
              {consoleConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <ServerConsole 
            serverId={serverId}
            onConnectionChange={setConsoleConnected}
          />
        </div>

        <div>
          <h2 className="text-xl font-bold mb-4">File Manager</h2>
          <FileManager serverId={serverId} />
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold mb-4">Power Controls</h2>
          <ServerControls 
            serverId={serverId}
            currentStatus={status}
            onStatusChange={setStatus}
          />
        </div>

        <div>
          <h2 className="text-xl font-bold mb-4">Resource Usage</h2>
          <ServerStats serverId={serverId} />
        </div>
      </div>
    </div>
  );
};

export default ServerManager;
```

**Save as:** `src/pages/ServerManager.jsx` (replace entire file)

---

## Testing Checklist

After making changes, test:

- [ ] Can navigate to `/dashboard` and see server list
- [ ] Can click "Create Server" button
- [ ] Can click a server card and navigate to `/server/:id`
- [ ] Console loads correctly
- [ ] File Manager loads correctly
- [ ] Can click "Back to Hub" and return to dashboard
- [ ] Sidebar changes when navigating between dashboards
- [ ] Browser back/forward buttons work
- [ ] Console WebSocket connects/disconnects properly
- [ ] No console errors in browser

---

## Rollback Plan

If something breaks:

```bash
# Revert changes
git checkout src/App.jsx
git checkout src/components/Dashboard.jsx
git checkout src/pages/ServerManager.jsx

# Delete new files
rm src/layouts/MainHubLayout.jsx
rm src/layouts/ServerPanelLayout.jsx
rm src/components/ServerSidebar.jsx
```

---

## Common Issues

**Issue:** Sidebar doesn't change  
**Fix:** Verify ServerPanelLayout is rendering ServerSidebar, not Sidebar

**Issue:** "Back to Hub" button doesn't work  
**Fix:** Ensure `useNavigate()` is called with `/dashboard`

**Issue:** Console doesn't connect  
**Fix:** Verify serverId is passed correctly via `useParams()`

**Issue:** React shows error "Outlet is not a component"  
**Fix:** Ensure you're importing Outlet from 'react-router-dom'

---

## What's Next

After this implementation:

1. ✅ Dashboard A and B are fully separated
2. ✅ You have different sidebars for each level
3. ✅ Routing is nested and extensible
4. ✅ 100% aligned with Master Architect Prompt

### Future: Add More Routes

```jsx
// In App.jsx, add more routes:

{/* Add this to STAGE 1 */}
<Route path="/billing" element={<BillingPage />} />
<Route path="/settings" element={<AccountSettings />} />

{/* Add this to STAGE 2 */}
<Route path="files" element={<FileManagerPage />} />
<Route path="settings" element={<ServerSettings />} />
<Route path="backups" element={<BackupsPage />} />
```

---

## Time Breakdown

| Task | Time | Difficulty |
|------|------|------------|
| Create MainHubLayout.jsx | 10 min | Easy |
| Create ServerPanelLayout.jsx | 15 min | Medium |
| Create ServerSidebar.jsx | 10 min | Easy |
| Update App.jsx | 15 min | Medium |
| Simplify Dashboard.jsx | 10 min | Easy |
| Simplify ServerManager.jsx | 10 min | Easy |
| Testing & debugging | 30 min | Medium |
| **TOTAL** | **90 min** | **Medium** |

---

## Success Criteria

After implementation, you should have:

✅ MainHubLayout shows account-level sidebar  
✅ ServerPanelLayout shows server-specific sidebar  
✅ Navigating between them works smoothly  
✅ WebSocket connections still work  
✅ All existing features unchanged  
✅ 100% Master Architect alignment  

---

**Created:** January 23, 2026  
**For:** Quick implementation guide

