/**
 * Node Management Routes
 * 
 * Handles the backend API for managing remote VPS nodes.
 * 
 * Endpoints:
 * POST   /api/nodes/create         - Add a new node
 * GET    /api/nodes                - List all nodes
 * GET    /api/nodes/:id            - Get node details
 * GET    /api/nodes/:id/health     - Check node health status
 * PUT    /api/nodes/:id            - Update node metadata
 * DELETE /api/nodes/:id            - Remove a node (admin only)
 */

const express = require('express');
const { PrismaClient } = require('@prisma/client');
const router = express.Router();
const prisma = new PrismaClient();

// Middleware imports
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/auth');

/**
 * POST /api/nodes/create
 * Add a new remote VPS node
 * 
 * Requires: Admin role
 * Body: { name, ip, location, secret }
 * 
 * Process:
 * 1. Verify user is admin
 * 2. Check if IP already exists (unique constraint)
 * 3. Verify connection to remote daemon (health check)
 * 4. Save node to database
 * 5. Return created node
 */
router.post('/create', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const { name, ip, location, secret } = req.body;

    // Validate required fields
    if (!name || !ip || !location || !secret) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: name, ip, location, secret'
      });
    }

    // Validate IP format (basic check)
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipRegex.test(ip) && !ip.match(/^[a-zA-Z0-9.-]+$/)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid IP address format'
      });
    }

    // Check if IP already exists in database
    const existingNode = await prisma.node.findUnique({
      where: { ip }
    });

    if (existingNode) {
      return res.status(409).json({
        success: false,
        message: `Node with IP ${ip} already exists`
      });
    }

    // Verify connection to remote daemon
    // This is a critical step - we don't want to save nodes that aren't online
    console.log(`[NodeController] Testing connection to ${name} at ${ip}:8080`);

    try {
      const healthResponse = await fetch(`http://${ip}:8080/api/health`, {
        method: 'GET',
        headers: {
          'x-node-secret': secret,
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      if (!healthResponse.ok) {
        console.warn(`[NodeController] Health check failed: ${healthResponse.statusText}`);
        return res.status(503).json({
          success: false,
          message: `Cannot reach daemon at ${ip}:8080. Check IP and secret.`
        });
      }

      const healthData = await healthResponse.json();
      console.log(`[NodeController] Health check passed for ${name}:`, healthData);
    } catch (error) {
      console.error(`[NodeController] Connection test failed:`, error.message);
      return res.status(503).json({
        success: false,
        message: `Connection test failed: ${error.message}`
      });
    }

    // Save node to database
    const newNode = await prisma.node.create({
      data: {
        name,
        ip,
        location,
        secret,
        status: 'ONLINE'
      }
    });

    console.log(`[NodeController] Node created successfully:`, newNode);

    res.status(201).json({
      success: true,
      message: 'Node linked successfully',
      node: newNode
    });

  } catch (error) {
    console.error('[NodeController] Error creating node:', error);
    
    // Handle Prisma unique constraint violations
    if (error.code === 'P2002') {
      return res.status(409).json({
        success: false,
        message: `This ${error.meta.target[0]} already exists`
      });
    }

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/nodes
 * List all registered nodes
 * 
 * Query params:
 * - status: Filter by status (ONLINE, OFFLINE, MAINTENANCE)
 * - location: Filter by location
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const { status, location } = req.query;

    let where = {};
    if (status) where.status = status;
    if (location) where.location = location;

    const nodes = await prisma.node.findMany({
      where,
      include: {
        servers: {
          select: {
            id: true,
            name: true,
            status: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      nodes,
      total: nodes.length
    });

  } catch (error) {
    console.error('[NodeController] Error fetching nodes:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/nodes/:id
 * Get details for a specific node
 */
router.get('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const node = await prisma.node.findUnique({
      where: { id },
      include: {
        servers: {
          select: {
            id: true,
            name: true,
            status: true,
            port: true,
            memory: true
          }
        }
      }
    });

    if (!node) {
      return res.status(404).json({
        success: false,
        message: 'Node not found'
      });
    }

    res.json({
      success: true,
      node
    });

  } catch (error) {
    console.error('[NodeController] Error fetching node:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * GET /api/nodes/:id/health
 * Check the health status of a remote node
 * 
 * Makes a request to the remote daemon's health endpoint
 * and returns status, uptime, and Docker health
 */
router.get('/:id/health', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    // Fetch node from database
    const node = await prisma.node.findUnique({ where: { id } });

    if (!node) {
      return res.status(404).json({
        success: false,
        message: 'Node not found'
      });
    }

    console.log(`[NodeHealth] Checking health of ${node.name} at ${node.ip}`);

    // Check daemon health
    try {
      const healthResponse = await fetch(`http://${node.ip}:8080/api/health`, {
        method: 'GET',
        headers: {
          'x-node-secret': node.secret,
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      if (healthResponse.ok) {
        const healthData = await healthResponse.json();

        // Update node status in database if it was offline
        if (node.status !== 'ONLINE') {
          await prisma.node.update({
            where: { id },
            data: { status: 'ONLINE' }
          });
        }

        res.json({
          success: true,
          node: {
            id: node.id,
            name: node.name,
            ip: node.ip,
            status: 'ONLINE',
            ...healthData
          }
        });
      } else {
        // Node responded but health check failed
        await prisma.node.update({
          where: { id },
          data: { status: 'OFFLINE' }
        });

        res.json({
          success: true,
          node: {
            id: node.id,
            name: node.name,
            status: 'OFFLINE',
            error: healthResponse.statusText
          }
        });
      }
    } catch (error) {
      // Cannot reach node
      console.warn(`[NodeHealth] Cannot reach ${node.name}:`, error.message);

      await prisma.node.update({
        where: { id },
        data: { status: 'OFFLINE' }
      });

      res.json({
        success: true,
        node: {
          id: node.id,
          name: node.name,
          status: 'OFFLINE',
          error: error.message
        }
      });
    }

  } catch (error) {
    console.error('[NodeHealth] Error checking node health:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * PUT /api/nodes/:id
 * Update node metadata
 * 
 * Requires: Admin role
 * Body: { name?, location? } (any updatable fields)
 */
router.put('/:id', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, location } = req.body;

    // Only allow certain fields to be updated
    const updateData = {};
    if (name) updateData.name = name;
    if (location) updateData.location = location;

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    const updatedNode = await prisma.node.update({
      where: { id },
      data: updateData
    });

    res.json({
      success: true,
      message: 'Node updated successfully',
      node: updatedNode
    });

  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({
        success: false,
        message: 'Node not found'
      });
    }

    console.error('[NodeController] Error updating node:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * DELETE /api/nodes/:id
 * Remove a node from the system
 * 
 * Requires: Admin role
 * Cascade: Orphans all servers on this node (sets nodeId to NULL)
 */
router.delete('/:id', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const { id } = req.params;

    // Get node details before deletion
    const node = await prisma.node.findUnique({ where: { id } });

    if (!node) {
      return res.status(404).json({
        success: false,
        message: 'Node not found'
      });
    }

    // Orphan all servers on this node (set nodeId to NULL)
    // This prevents deletion failures due to foreign key constraints
    await prisma.server.updateMany({
      where: { nodeId: id },
      data: { nodeId: null }
    });

    // Delete the node
    await prisma.node.delete({ where: { id } });

    console.log(`[NodeController] Node ${node.name} deleted, orphaned ${node.servers?.length || 0} servers`);

    res.json({
      success: true,
      message: `Node '${node.name}' removed. ${node.servers?.length || 0} servers orphaned.`
    });

  } catch (error) {
    console.error('[NodeController] Error deleting node:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
