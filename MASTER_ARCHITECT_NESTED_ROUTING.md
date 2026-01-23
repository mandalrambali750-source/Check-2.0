# Master Architect Implementation: Two-Dashboard Nested Routing

**Status:** Implementation Guide for Nested Routing Pattern  
**Date:** January 23, 2026  
**Difficulty:** Medium (2-3 hours implementation)  
**Impact:** Significantly improves code organization and dashboard separation

---

## Overview: Current vs. Recommended

### Current Structure (Flat Routing)
```
App.jsx
├─ /dashboard → Dashboard component (with DashboardLayout inside)
└─ /server/:id → ServerManager component (with DashboardLayout inside)

Problem: Layout switching happens inside components, not at routing level
```

### Recommended Structure (Nested Routing with Layout Separation)
```
App.jsx
├─ /dashboard (MainHubLayout)
│  ├─ /dashboard → ServerList component
│  ├─ /billing → Billing component
│  └─ /create-server → CreateServer component
│
└─ /server/:serverId (ServerPanelLayout)
   ├─ /server/:serverId → Console component (overview)
   ├─ /server/:serverId/files → FileManager component
   └─ /server/:serverId/settings → ServerSettings component

Benefit: Layout switching happens at routing level (React Router handles it)
```

---

## Step 1: Create MainHubLayout

**File:** `src/layouts/MainHubLayout.jsx`

This layout is for Dashboard A (Account-Level Hub). It displays:
- Sidebar: Home, My Servers, Billing, Support, Settings
- Topbar: User profile, logout
- Content area: Main hub pages

```jsx
import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';

/**
 * MainHubLayout - Dashboard A (Account Level)
 * 
 * Used for routes:
 * - /dashboard (server list)
 * - /billing
 * - /create-server
 * 
 * Features:
 * - General sidebar (account-level navigation)
 * - Topbar with user profile
 * - Shared layout for all account-level pages
 */

const MainHubLayout = () => {
  return (
    <div className="flex h-screen bg-brand.darker text-slate-100 font-sans">
      {/* Account-Level Sidebar */}
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Topbar */}
        <Topbar />

        {/* Main Content - Nested Route Output */}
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

---

## Step 2: Create ServerPanelLayout

**File:** `src/layouts/ServerPanelLayout.jsx`

This layout is for Dashboard B (Instance-Level Control Panel). It displays:
- Server-specific sidebar: Console, Files, Backups, Settings
- Topbar: "Back to Hub", server status, server name
- Content area: Server management pages

```jsx
import React, { useState, useEffect } from 'react';
import { Outlet, useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import ServerSidebar from '../components/ServerSidebar';
import Topbar from '../components/Topbar';

/**
 * ServerPanelLayout - Dashboard B (Instance Level)
 * 
 * Used for routes:
 * - /server/:serverId (console overview)
 * - /server/:serverId/files
 * - /server/:serverId/settings
 * 
 * Features:
 * - Server-specific sidebar (instance-level navigation)
 * - Topbar with "Back to Hub" button
 * - Server status indicator
 * - Shared layout for all instance-level pages
 */

const ServerPanelLayout = () => {
  const { serverId } = useParams(); // Extract serverId from URL
  const navigate = useNavigate();
  const { token } = useAuth();
  
  const [server, setServer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  /**
   * Fetch server data on mount to validate ownership
   * If user doesn't own this server, redirect to dashboard
   */
  useEffect(() => {
    const fetchServer = async () => {
      if (!serverId || !token) {
        navigate('/dashboard');
        return;
      }

      try {
        const response = await fetch(
          `${process.env.REACT_APP_API_URL || 'http://localhost:3002'}/api/servers/${serverId}`,
          {
            headers: {
              'Authorization': `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          if (response.status === 404) {
            toast.error('Server not found');
            navigate('/dashboard');
            return;
          }
          throw new Error('Failed to fetch server');
        }

        const data = await response.json();
        setServer(data.server);
      } catch (err) {
        console.error('[ServerPanelLayout] Error:', err);
        setError(err.message);
        toast.error('Failed to load server');
        navigate('/dashboard');
      } finally {
        setLoading(false);
      }
    };

    fetchServer();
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

  if (!server) {
    return (
      <div className="flex items-center justify-center h-screen bg-brand.darker">
        <div className="text-center">
          <p className="text-red-400 mb-4">Server not found</p>
          <button
            onClick={() => navigate('/dashboard')}
            className="px-4 py-2 bg-accent hover:bg-accent/90 rounded-lg"
          >
            Back to Servers
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-brand.darker text-slate-100 font-sans">
      {/* Server-Specific Sidebar */}
      <ServerSidebar serverId={serverId} serverName={server.name} />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Topbar with Back Button */}
        <div className="bg-brand.darker border-b border-brand.border px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center gap-2 text-slate-400 hover:text-white transition"
              title="Back to server list"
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

          {/* Server Status Indicator */}
          <div className="flex items-center gap-2">
            <div
              className={`w-3 h-3 rounded-full ${
                server.status === 'online'
                  ? 'bg-green-500 animate-pulse'
                  : 'bg-red-500'
              }`}
            />
            <span className="text-sm capitalize font-semibold">
              {server.status}
            </span>
          </div>
        </div>

        {/* Main Content - Nested Route Output */}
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

---

## Step 3: Create ServerSidebar Component

**File:** `src/components/ServerSidebar.jsx`

This sidebar is specific to Dashboard B (instance level). Shows: Console, Files, Settings.

```jsx
import React from 'react';
import { NavLink } from 'react-router-dom';
import { Terminal, FileText, Settings, HardDrive } from 'lucide-react';

/**
 * ServerSidebar - Instance-Level Navigation
 * 
 * Shows navigation items specific to server management:
 * - Console
 * - Files
 * - Backups (future)
 * - Settings
 */

const ServerSidebar = ({ serverId, serverName }) => {
  const navItems = [
    { path: `/server/${serverId}`, label: 'Console', icon: Terminal },
    { path: `/server/${serverId}/files`, label: 'Files', icon: FileText },
    { path: `/server/${serverId}/backups`, label: 'Backups', icon: HardDrive },
    { path: `/server/${serverId}/settings`, label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-brand.darker h-screen border-r border-brand.border p-4 flex flex-col">
      {/* Logo / Server Name */}
      <div className="mb-8">
        <h3 className="text-sm font-bold text-accent uppercase tracking-wider">
          Server Control
        </h3>
        <p className="text-xs text-slate-400 mt-1 truncate">{serverName}</p>
      </div>

      {/* Navigation */}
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

      {/* Server Info Footer */}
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

---

## Step 4: Update App.jsx to Nested Routing

**File:** `src/App.jsx`

This is the main change. Replace flat routing with nested routing using layouts.

```jsx
import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'

// Pages
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'

// Layouts
import MainHubLayout from './layouts/MainHubLayout'
import ServerPanelLayout from './layouts/ServerPanelLayout'

// Dashboard A Pages (Account Level)
import Dashboard from './components/Dashboard' // Or rename to ServerList
import CreateServerForm from './components/CreateServerForm' // Or create CreateServer page
// import BillingPage from './pages/BillingPage' // (future)

// Dashboard B Pages (Instance Level)
import ServerManager from './pages/ServerManager' // Rename to Console or ConsoleView
// import FileManager from './components/FileManager' // (future, nested route)
// import ServerSettings from './pages/ServerSettings' // (future, nested route)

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
          {/* ========================================
              PUBLIC ROUTES (No authentication required)
              ======================================== */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* ========================================
              STAGE 1: MAIN HUB (Account-Level)
              ======================================== */}
          <Route 
            element={
              <ProtectedRoute>
                <MainHubLayout />
              </ProtectedRoute>
            }
          >
            {/* Server list (default) */}
            <Route path="/dashboard" element={<Dashboard />} />
            
            {/* Create new server */}
            <Route path="/create-server" element={<CreateServerForm />} />
            
            {/* Billing (future) */}
            {/* <Route path="/billing" element={<BillingPage />} /> */}
          </Route>

          {/* ========================================
              STAGE 2: SERVER PANEL (Instance-Level)
              ======================================== */}
          <Route 
            path="/server/:serverId"
            element={
              <ProtectedRoute>
                <ServerPanelLayout />
              </ProtectedRoute>
            }
          >
            {/* Console/Overview (index route) */}
            <Route index element={<ServerManager />} />
            
            {/* File Manager (future) */}
            {/* <Route path="files" element={<FileManager />} /> */}
            
            {/* Server Settings (future) */}
            {/* <Route path="settings" element={<ServerSettings />} /> */}
          </Route>

          {/* ========================================
              DEFAULT REDIRECTS
              ======================================== */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  )
}

export default App
```

---

## Step 5: Update Components for Nested Routing

### Update Dashboard Component

The Dashboard component no longer needs to wrap itself with DashboardLayout. It just renders content:

```jsx
// src/components/Dashboard.jsx (simplified)

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import CreateServerForm from './CreateServerForm';
import DeploymentSuccess from './DeploymentSuccess';
import ServerCard from './ServerCard';
import { useServerStore } from '../store/serverStore';

/**
 * Dashboard - Server List (Dashboard A)
 * Now rendered INSIDE MainHubLayout
 * No need to wrap with layout here
 */

const Dashboard = () => {
  const [currentView, setCurrentView] = useState('servers');
  const [newServerData, setNewServerData] = useState(null);
  const { servers, fetchServers, addServer } = useServerStore();
  const navigate = useNavigate();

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

  // Now this just returns the content, no layout wrapper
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

### Update ServerManager Component

Similarly, ServerManager should NOT wrap itself with layout:

```jsx
// src/pages/ServerManager.jsx (simplified)

import React, { useState, useEffect } from 'react';
import { useParams, useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import ServerConsole from '../components/ServerConsole';
import ServerStats from '../components/ServerStats';
import ServerControls from '../components/ServerControls';
import FileManager from '../components/FileManager';

/**
 * ServerManager - Console View (Dashboard B)
 * Now rendered INSIDE ServerPanelLayout
 * Receives server data via useOutletContext
 * No need to wrap with layout here
 */

const ServerManager = () => {
  const { serverId } = useParams();
  const { server } = useOutletContext(); // Get server data from layout
  
  const [status, setStatus] = useState('offline');
  const [consoleConnected, setConsoleConnected] = useState(false);

  useEffect(() => {
    if (server) {
      setStatus(server.status);
    }
  }, [server]);

  const handleStatusChange = (newStatus) => {
    setStatus(newStatus);
  };

  const handleConsoleConnectionChange = (connected) => {
    setConsoleConnected(connected);
  };

  if (!server) {
    return <div className="text-center py-12">Server data not available</div>;
  }

  // Now this just returns the content, no layout wrapper
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left column - Console and File Manager */}
      <div className="lg:col-span-2 space-y-6">
        {/* Console */}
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
            onConnectionChange={handleConsoleConnectionChange}
          />
        </div>

        {/* File Manager */}
        <div>
          <h2 className="text-xl font-bold mb-4">File Manager</h2>
          <FileManager serverId={serverId} />
        </div>
      </div>

      {/* Right column - Controls and Stats */}
      <div className="space-y-6">
        {/* Power Controls */}
        <div>
          <h2 className="text-xl font-bold mb-4">Power Controls</h2>
          <ServerControls 
            serverId={serverId}
            currentStatus={status}
            onStatusChange={handleStatusChange}
          />
        </div>

        {/* Live Stats */}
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

---

## Step 6: Verify ProtectedRoute

Make sure ProtectedRoute only checks authentication, not routing:

```jsx
// src/components/ProtectedRoute.jsx

import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * ProtectedRoute - Wraps routes that require authentication
 * Redirects unauthenticated users to login
 */

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-brand.darker">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-accent mb-4"></div>
          <p className="text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

export default ProtectedRoute;
```

---

## Step 7: Create Future Nested Pages

For completeness, here are templates for the nested pages you'll add:

### FileManager Page (Future)

```jsx
// src/pages/FileManager.jsx

import React from 'react';
import { useOutletContext } from 'react-router-dom';
import FileManager from '../components/FileManager';

/**
 * FileManager Page - /server/:serverId/files
 * Rendered inside ServerPanelLayout
 */

const FileManagerPage = () => {
  const { serverId } = useOutletContext();

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">File Manager</h1>
      <FileManager serverId={serverId} />
    </div>
  );
};

export default FileManagerPage;
```

### ServerSettings Page (Future)

```jsx
// src/pages/ServerSettings.jsx

import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

/**
 * ServerSettings Page - /server/:serverId/settings
 * Rendered inside ServerPanelLayout
 */

const ServerSettings = () => {
  const { server, serverId } = useOutletContext();
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);

  const handleSaveSettings = async () => {
    setLoading(true);
    try {
      // TODO: Implement settings save logic
      toast.success('Settings saved');
    } catch (error) {
      toast.error('Failed to save settings');
    } finally {
      setLoading(false);
    }
  };

  if (!server) return null;

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Server Settings</h1>
      
      <div className="bg-brand.card border border-brand.border rounded-lg p-6 space-y-6">
        {/* Settings form fields here */}
        <div>
          <label className="block text-sm font-semibold mb-2">Server Name</label>
          <input 
            type="text" 
            defaultValue={server.name}
            className="w-full bg-brand.darker border border-brand.border rounded-lg px-4 py-2 text-slate-100"
          />
        </div>

        <button
          onClick={handleSaveSettings}
          disabled={loading}
          className="px-4 py-2 bg-accent hover:bg-accent/90 rounded-lg font-semibold transition disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </div>
  );
};

export default ServerSettings;
```

---

## Migration Checklist

### Phase 1: Setup (30 minutes)
- [ ] Create `MainHubLayout.jsx`
- [ ] Create `ServerPanelLayout.jsx`
- [ ] Create `ServerSidebar.jsx`
- [ ] Update `App.jsx` to nested routing

### Phase 2: Component Updates (30 minutes)
- [ ] Simplify `Dashboard.jsx` (remove layout wrapper)
- [ ] Simplify `ServerManager.jsx` (remove layout wrapper)
- [ ] Verify `ProtectedRoute.jsx` works with new structure

### Phase 3: Testing (30 minutes)
- [ ] Test navigation from /dashboard to /server/:id
- [ ] Test "Back to Hub" button in ServerPanelLayout
- [ ] Test server list loads correctly
- [ ] Test console loads correctly
- [ ] Test browser back/forward buttons work
- [ ] Test direct URL access works (/server/123)

### Phase 4: Future Routes (2-3 hours)
- [ ] Create `FileManagerPage.jsx`
- [ ] Create `ServerSettings.jsx`
- [ ] Create `BillingPage.jsx`
- [ ] Add routes to App.jsx

### Phase 5: Testing & Cleanup (1 hour)
- [ ] Full end-to-end testing
- [ ] Remove old/unused components
- [ ] Update documentation

---

## Key Improvements

### Before (Current)
```
App.jsx (flat)
├─ /dashboard → Dashboard (internally wrapped with DashboardLayout)
└─ /server/:id → ServerManager (internally wrapped with DashboardLayout)

Problems:
- Layout switching happens inside components
- Sidebar is always the same (no server-specific sidebar)
- Routing structure is hard to extend
```

### After (Recommended)
```
App.jsx (nested)
├─ MainHubLayout (Outlet)
│  ├─ /dashboard → Dashboard content
│  ├─ /billing → Billing content
│  └─ /create-server → CreateServer content
└─ ServerPanelLayout (Outlet)
   ├─ /server/:id → Console content
   ├─ /server/:id/files → FileManager content
   └─ /server/:id/settings → Settings content

Benefits:
- Layout switching happens at routing level
- Different sidebars for each dashboard
- Easy to add new routes
- Clean separation of concerns
- Better testability
```

---

## File Structure After Migration

```
src/
├─ layouts/
│  ├─ DashboardLayout.jsx (keep for reference, may deprecate)
│  ├─ MainHubLayout.jsx (NEW)
│  └─ ServerPanelLayout.jsx (NEW)
│
├─ components/
│  ├─ Sidebar.jsx (for MainHubLayout)
│  ├─ ServerSidebar.jsx (NEW, for ServerPanelLayout)
│  ├─ Dashboard.jsx (simplified)
│  ├─ ServerCard.jsx
│  ├─ ServerConsole.jsx
│  ├─ ServerStats.jsx
│  ├─ ServerControls.jsx
│  ├─ FileManager.jsx
│  ├─ CreateServerForm.jsx
│  └─ ProtectedRoute.jsx
│
├─ pages/
│  ├─ LoginPage.jsx
│  ├─ RegisterPage.jsx
│  ├─ ServerManager.jsx (simplified to ConsoleView)
│  ├─ FileManager.jsx (NEW)
│  ├─ ServerSettings.jsx (NEW)
│  └─ BillingPage.jsx (NEW, future)
│
├─ App.jsx (updated with nested routing)
└─ ...rest of files
```

---

## Testing Strategy

### Test 1: Navigation Flow
```
1. Start at /login
2. Log in → Navigate to /dashboard
3. Click "Create Server"
4. Click a server card
5. Should navigate to /server/:id with ServerPanelLayout visible
6. Click "Console" in sidebar
7. Click "Files" in sidebar
8. Click "Back to Hub"
9. Should return to /dashboard with MainHubLayout visible
```

### Test 2: URL Direct Access
```
1. Manually type /server/123-abc in browser
2. Should load ServerPanelLayout with that server
3. Backend should validate ownership (404 if not owned)
```

### Test 3: Browser Navigation
```
1. Navigate to /server/:id
2. Click browser back button
3. Should return to /dashboard
4. Click browser forward button
5. Should return to /server/:id
```

### Test 4: Layout Switching
```
1. On /dashboard → Verify MainHubLayout (Sidebar with Home, Billing, Create)
2. Navigate to /server/:id → Verify ServerPanelLayout (Sidebar with Console, Files, Settings)
3. Navigate back to /dashboard → Verify MainHubLayout again
```

---

## Potential Issues & Solutions

### Issue 1: State Loss on Navigation
**Problem:** Going from /server/:id back to /dashboard might lose server list data

**Solution:** Implement caching in Zustand store
```javascript
// serverStore.js
const useServerStore = create((set) => ({
  servers: [],
  lastFetch: null,
  
  fetchServers: async () => {
    // Don't fetch if data is recent
    if (get().lastFetch && Date.now() - get().lastFetch < 60000) {
      return;
    }
    // Fetch...
  }
}));
```

### Issue 2: Server Data Stale
**Problem:** When switching between servers, old server data persists

**Solution:** Invalidate cache when serverId changes
```javascript
// ServerPanelLayout.jsx
useEffect(() => {
  // Fetch fresh data when serverId changes
  fetchServer();
}, [serverId, token]);
```

### Issue 3: Sidebar Active State
**Problem:** Active state doesn't persist correctly across navigation

**Solution:** Use React Router's `NavLink` with proper `end` prop
```javascript
<NavLink 
  to={`/server/${serverId}/console`}
  end // Ensure exact match
  className={({ isActive }) => isActive ? 'active' : ''}
>
  Console
</NavLink>
```

---

## Deployment Notes

1. **Test thoroughly** - This is a significant routing change
2. **Backup current code** - Create a branch before making changes
3. **Update documentation** - Reflect new route structure
4. **Monitor errors** - Watch console for routing errors post-deployment
5. **Gradual rollout** - Consider feature flag if needed

---

## Summary

This nested routing pattern:
- ✅ Improves code organization
- ✅ Enables separate sidebars per dashboard
- ✅ Makes routing structure extensible
- ✅ Follows React Router best practices
- ✅ Maintains perfect two-dashboard separation
- ✅ Improves testability

**Time to implement:** 2-3 hours  
**Difficulty:** Medium  
**Impact:** High (significantly improves architecture)

---

**Created:** January 23, 2026  
**For:** Master Architect Implementation

