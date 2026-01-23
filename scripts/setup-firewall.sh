#!/bin/bash

################################################################################
# LightNode Firewall Configuration Script
# 
# Configures UFW (Uncomplicated Firewall) to allow necessary ports while
# protecting the PostgreSQL database from public access.
# 
# Usage:
#   sudo bash scripts/setup-firewall.sh
#   sudo bash scripts/setup-firewall.sh --reset  (to disable all rules)
#
# Port Allocation:
#   - SSH: 22 (admin access)
#   - HTTP: 80 (redirect to HTTPS)
#   - HTTPS: 443 (secure web access)
#   - Backend API: 3002 (Express + WebSocket)
#   - PostgreSQL: 5432 (PRIVATE - blocked from internet)
#   - Minecraft Servers: 25565-25599 (game servers)
#   - Nginx Proxy: 81 (admin panel)
#
# Security Rules:
#   ✅ SSH always allowed (admin access)
#   ✅ HTTP/HTTPS for web dashboard
#   ✅ Backend API for WebSocket connections
#   ✅ Minecraft ports for players
#   ❌ PostgreSQL blocked from external access (internal only)
#
################################################################################

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Functions
print_header() {
  echo -e "\n${BLUE}=== $1 ===${NC}\n"
}

print_success() {
  echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
  echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
  echo -e "${RED}❌ $1${NC}"
}

# Check if running as root
if [[ $EUID -ne 0 ]]; then
  print_error "This script must be run as root (use sudo)"
  exit 1
fi

print_header "LightNode Firewall Configuration"

# Check if UFW is installed
if ! command -v ufw &> /dev/null; then
  print_warning "UFW not installed. Installing..."
  apt-get update
  apt-get install -y ufw
  print_success "UFW installed"
fi

# Handle reset flag
if [[ "$1" == "--reset" ]]; then
  print_warning "Resetting firewall to default state..."
  ufw --force reset
  ufw disable
  print_success "Firewall reset and disabled"
  exit 0
fi

# Step 1: Set default policies
print_header "Step 1: Set Default Policies"
echo "Setting default policies..."
ufw default deny incoming
ufw default allow outgoing
print_success "Default policies: Deny incoming, Allow outgoing"

# Step 2: Allow SSH (critical for server access)
print_header "Step 2: Enable SSH (Admin Access)"
echo "Allowing SSH on port 22..."
ufw allow 22/tcp comment "SSH admin access"
print_success "SSH allowed on port 22"

# Step 3: Allow HTTP/HTTPS (web dashboard)
print_header "Step 3: Enable HTTP/HTTPS (Web Dashboard)"
echo "Allowing HTTP on port 80..."
ufw allow 80/tcp comment "HTTP - redirect to HTTPS"
echo "Allowing HTTPS on port 443..."
ufw allow 443/tcp comment "HTTPS - secure web access"
print_success "HTTP/HTTPS allowed on ports 80/443"

# Step 4: Allow Backend API (WebSocket connections)
print_header "Step 4: Enable Backend API (Express Server)"
echo "Allowing Backend API on port 3002..."
ufw allow 3002/tcp comment "Backend API - Express + Socket.io"
print_success "Backend API allowed on port 3002"

# Step 5: Allow Minecraft Game Servers
print_header "Step 5: Enable Minecraft Game Servers"
echo "Allowing Minecraft on ports 25565-25599 (TCP & UDP)..."
ufw allow 25565:25599/tcp comment "Minecraft servers - TCP"
ufw allow 25565:25599/udp comment "Minecraft servers - UDP"
print_success "Minecraft servers allowed on ports 25565-25599"

# Step 6: Allow Nginx Proxy Manager
print_header "Step 6: Enable Nginx Proxy Manager"
echo "Allowing Nginx Proxy Manager on port 81..."
ufw allow 81/tcp comment "Nginx Proxy Manager - admin panel"
print_success "Nginx Proxy Manager allowed on port 81"

# Step 7: BLOCK PostgreSQL from external access (SECURITY CRITICAL)
print_header "Step 7: Protect PostgreSQL (CRITICAL SECURITY)"
echo "PostgreSQL will be accessible ONLY from localhost..."
echo "This prevents unauthorized database access from the internet"
# Note: UFW denies by default, so no explicit rule needed
print_success "PostgreSQL port 5432 remains BLOCKED from internet"

# Step 8: Enable UFW
print_header "Step 8: Enable Firewall"
echo "Enabling UFW..."
echo "y" | ufw enable >/dev/null 2>&1 || ufw enable
print_success "UFW firewall enabled"

# Step 9: Display configuration
print_header "Firewall Status"
echo "Showing active firewall rules:"
echo ""
ufw status numbered
echo ""

# Step 10: Verification summary
print_header "Firewall Configuration Summary"
echo -e "${GREEN}Allowed Ports:${NC}"
echo "  ✅ 22/TCP    - SSH (admin access)"
echo "  ✅ 80/TCP    - HTTP (web dashboard)"
echo "  ✅ 443/TCP   - HTTPS (secure dashboard)"
echo "  ✅ 3002/TCP  - Backend API (Express + WebSocket)"
echo "  ✅ 25565-25599/TCP  - Minecraft servers"
echo "  ✅ 25565-25599/UDP  - Minecraft servers"
echo "  ✅ 81/TCP    - Nginx Proxy Manager admin"
echo ""
echo -e "${RED}Blocked Ports:${NC}"
echo "  ❌ 5432/TCP  - PostgreSQL (internal only)"
echo "  ❌ All other ports (default deny)"
echo ""

# Additional information
print_header "Additional Configuration Steps"
echo "1. ${BLUE}Configure Nginx Proxy Manager${NC}:"
echo "   - Access at http://YOUR-IP:81"
echo "   - Default: admin@example.com / changeme"
echo "   - Create proxy hosts for dashboard & API"
echo ""
echo "2. ${BLUE}Enable Let's Encrypt SSL${NC}:"
echo "   - In Nginx dashboard, enable SSL for each proxy host"
echo "   - Automatic renewal handled by Nginx"
echo ""
echo "3. ${BLUE}Verify Firewall${NC}:"
echo "   - From another machine: netstat -an | grep ESTABLISHED"
echo "   - Try connecting to Minecraft servers on 25565+"
echo "   - Frontend should be accessible on port 80/443"
echo ""

print_success "Firewall configuration complete!"
echo ""
echo "To view firewall status at any time:"
echo "  ${BLUE}sudo ufw status numbered${NC}"
echo ""
echo "To add/remove rules later:"
echo "  ${BLUE}sudo ufw allow <port>${NC}"
echo "  ${BLUE}sudo ufw deny <port>${NC}"
echo "  ${BLUE}sudo ufw delete allow <port>${NC}"
echo ""
