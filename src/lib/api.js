/**
 * API Configuration
 * Handles backend URL for both localhost and deployed environments
 */

// Detect if we're in a dev container or local environment
const getApiBaseUrl = () => {
  const hostname = window.location.hostname;
  
  // If on localhost/127.0.0.1, use port 3002 for backend
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:3002';
  }
  
  // If running on a remote host (codespace), construct the backend URL
  // For codespace domains, use HTTP (GitHub Codespaces forwards ports)
  if (hostname && hostname !== 'localhost' && hostname !== '127.0.0.1') {
    return `http://${hostname}:3002`;
  }
  
  // Fallback
  return 'http://localhost:3002';
};

export const API_BASE_URL = getApiBaseUrl();

export const apiCall = async (endpoint, options = {}) => {
  const url = `${API_BASE_URL}${endpoint}`;
  
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      }
    });

    return response;
  } catch (error) {
    throw new Error(`Failed to connect to ${url}: ${error.message}`);
  }
};

