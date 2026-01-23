/**
 * AddNode Component
 * 
 * Admin form to link a new remote VPS node to the control panel.
 * This enables infinite scaling without code changes - just "plug and play" new nodes.
 * 
 * Features:
 * - Form to enter node name, IP, location, and secret
 * - Validates that the remote daemon is accessible
 * - Tests the connection before saving
 * - Shows status indicators (online/offline)
 */

import React, { useState } from 'react';
import { Server, Globe, Lock, Save, AlertCircle, CheckCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

export default function AddNode() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null);
  
  const [formData, setFormData] = useState({
    name: '',
    ip: '',
    location: '',
    secret: ''
  });

  /**
   * Test connection to remote daemon
   * Verifies the node is online and the secret is correct
   */
  const testConnection = async () => {
    if (!formData.ip || !formData.secret) {
      toast.error('Please enter IP and secret first');
      return;
    }

    setTesting(true);
    try {
      // Try to reach the remote daemon's health check endpoint
      const response = await fetch(`http://${formData.ip}:8080/api/health`, {
        method: 'GET',
        headers: {
          'x-node-secret': formData.secret,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setConnectionStatus({
          success: true,
          message: `✅ Connected to ${formData.name || 'Node'} (Status: ${data.status || 'OK'})`
        });
        toast.success('Node connection successful!');
      } else {
        setConnectionStatus({
          success: false,
          message: `❌ Connection failed: ${response.statusText}`
        });
        toast.error(`Connection failed: ${response.statusText}`);
      }
    } catch (error) {
      setConnectionStatus({
        success: false,
        message: `❌ Connection error: ${error.message}`
      });
      toast.error(`Connection error: ${error.message}`);
    } finally {
      setTesting(false);
    }
  };

  /**
   * Submit form to save node to database
   */
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate required fields
    if (!formData.name || !formData.ip || !formData.location || !formData.secret) {
      toast.error('Please fill in all fields');
      return;
    }

    // Require successful connection test
    if (!connectionStatus?.success) {
      toast.error('Please test connection first');
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3002';
      
      // Save the new Node to the Database
      const response = await fetch(`${apiUrl}/api/nodes/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        const data = await response.json();
        toast.success('✅ Node linked successfully!');
        setTimeout(() => navigate('/admin/nodes'), 1000);
      } else {
        const error = await response.json();
        toast.error(`Failed to save node: ${error.message}`);
      }
    } catch (error) {
      console.error('[AddNode Error]', error);
      toast.error(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white">Link New Node</h1>
        <p className="text-slate-400">Expand your infrastructure by connecting a remote VPS.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Node Name */}
        <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
          <label className="flex items-center text-sm font-bold text-slate-300 mb-2">
            <Server size={16} className="mr-2 text-blue-500" /> NODE NAME
          </label>
          <input 
            type="text" 
            placeholder="e.g., EU-Germany-01"
            className="w-full bg-slate-900 border border-slate-700 p-3 rounded-lg text-white focus:border-blue-500 focus:outline-none transition"
            value={formData.name}
            onChange={(e) => setFormData({...formData, name: e.target.value})}
          />
          <p className="text-xs text-slate-500 mt-2">A friendly name for this node (e.g., "US-East", "EU-Frankfurt")</p>
        </div>

        <div className="grid grid-cols-2 gap-6">
          {/* IP Address */}
          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
            <label className="flex items-center text-sm font-bold text-slate-300 mb-2">
              <Globe size={16} className="mr-2 text-purple-500" /> PUBLIC IP
            </label>
            <input 
              type="text" 
              placeholder="135.181.xxx.xxx"
              className="w-full bg-slate-900 border border-slate-700 p-3 rounded-lg text-white focus:border-purple-500 focus:outline-none transition"
              value={formData.ip}
              onChange={(e) => setFormData({...formData, ip: e.target.value})}
            />
            <p className="text-xs text-slate-500 mt-2">Public IP or hostname of the VPS</p>
          </div>

          {/* Location */}
          <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
            <label className="text-sm font-bold text-slate-300 mb-2 block">
              LOCATION
            </label>
            <input 
              type="text" 
              placeholder="Frankfurt, Germany"
              className="w-full bg-slate-900 border border-slate-700 p-3 rounded-lg text-white focus:border-green-500 focus:outline-none transition"
              value={formData.location}
              onChange={(e) => setFormData({...formData, location: e.target.value})}
            />
            <p className="text-xs text-slate-500 mt-2">Physical or cloud region</p>
          </div>
        </div>

        {/* Secret Key */}
        <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
          <label className="flex items-center text-sm font-bold text-slate-300 mb-2">
            <Lock size={16} className="mr-2 text-red-500" /> DAEMON SECRET
          </label>
          <input 
            type="password" 
            placeholder="Paste the NODE_SECRET from remote VPS .env"
            className="w-full bg-slate-900 border border-slate-700 p-3 rounded-lg text-white font-mono focus:border-red-500 focus:outline-none transition"
            value={formData.secret}
            onChange={(e) => setFormData({...formData, secret: e.target.value})}
          />
          <p className="text-xs text-slate-500 mt-2">
            Must match the <code>NODE_SECRET</code> in daemon.js on the remote server.
          </p>
        </div>

        {/* Connection Status */}
        {connectionStatus && (
          <div className={`flex items-start p-4 rounded-lg border ${
            connectionStatus.success 
              ? 'bg-green-900/20 border-green-700' 
              : 'bg-red-900/20 border-red-700'
          }`}>
            {connectionStatus.success ? (
              <CheckCircle size={20} className="text-green-500 mr-3 mt-0.5 flex-shrink-0" />
            ) : (
              <AlertCircle size={20} className="text-red-500 mr-3 mt-0.5 flex-shrink-0" />
            )}
            <p className={connectionStatus.success ? 'text-green-400' : 'text-red-400'}>
              {connectionStatus.message}
            </p>
          </div>
        )}

        {/* Test Connection Button */}
        <button 
          type="button"
          onClick={testConnection}
          disabled={testing}
          className="w-full bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 text-white font-bold py-3 rounded-lg flex items-center justify-center transition"
        >
          {testing ? '🔄 Testing...' : '🔌 Test Connection'}
        </button>

        {/* Submit Button */}
        <button 
          type="submit"
          disabled={loading || !connectionStatus?.success}
          className="w-full bg-green-600 hover:bg-green-700 disabled:bg-green-900 text-white font-bold py-4 rounded-lg flex items-center justify-center shadow-lg transition"
        >
          {loading ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
              Saving Node...
            </>
          ) : (
            <>
              <Save size={20} className="mr-2" /> CONNECT NODE
            </>
          )}
        </button>
      </form>

      {/* Help Text */}
      <div className="bg-blue-900/20 border border-blue-700 p-4 rounded-lg">
        <h3 className="text-blue-400 font-bold mb-2">How to set up the remote VPS:</h3>
        <ol className="text-blue-300 text-sm space-y-1">
          <li>1. SSH into your VPS and clone the daemon folder</li>
          <li>2. Run <code>npm install</code> and set up <code>.env</code></li>
          <li>3. Set <code>NODE_SECRET</code> in the daemon's .env file</li>
          <li>4. Start the daemon: <code>npm start</code></li>
          <li>5. Return here and fill in the form above</li>
          <li>6. Click "Test Connection" to verify</li>
          <li>7. Click "Connect Node" to save</li>
        </ol>
      </div>
    </div>
  );
}
