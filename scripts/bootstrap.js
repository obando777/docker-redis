#!/usr/bin/env node

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const ConfigLoader = require('./config-loader');

/**
 * Bootstrap helper for dynamic Redis instance management
 */
class BootstrapHelper {
  constructor() {
    this.configLoader = new ConfigLoader();
  }

  /**
   * Check health of all configured Redis instances
   * @returns {Promise<Object>} Health status for each instance
   */
  async checkAllInstancesHealth() {
    console.log('🔍 Checking Redis service status...');
    console.log('=================================');

    const redisConfig = this.configLoader.getRedisConfig();
    const healthResults = {};
    
    for (let i = 1; i <= redisConfig.instanceCount; i++) {
      const containerName = `redis-instance-${i}`;
      const port = redisConfig.startingPort + i - 1;
      const serviceName = `Redis-${i}`;
      
      try {
        const isHealthy = await this.checkInstanceHealth(containerName, port);
        healthResults[serviceName] = isHealthy;
        
        if (isHealthy) {
          console.log(`✅ ${serviceName} is healthy`);
        } else {
          console.log(`❌ ${serviceName} container not running or not responding`);
        }
      } catch (error) {
        console.log(`❌ ${serviceName} health check failed: ${error.message}`);
        healthResults[serviceName] = false;
      }
    }

    return healthResults;
  }

  /**
   * Check health of a single Redis instance
   * @param {string} containerName - Container name to check
   * @param {number} port - Port to check
   * @returns {Promise<boolean>} Health status
   */
  async checkInstanceHealth(containerName, port) {
    // Check if container exists and is running
    const psResult = await this.executeDockerCmd(['ps', '--format', 'table {{.Names}}']);
    if (!psResult.success || !psResult.output.includes(containerName)) {
      return false;
    }

    // Check if container is actually running (not just exists)
    const runningResult = await this.executeDockerCmd([
      'ps', '--filter', `name=^${containerName}$`, '--filter', 'status=running', 
      '--format', '{{.Names}}'
    ]);
    
    if (!runningResult.success || !runningResult.output.includes(containerName)) {
      return false;
    }

    // Check if Redis is responding to ping (retry up to 3 times)
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const pingResult = await this.executeDockerCmd(['exec', containerName, 'redis-cli', 'ping']);
        if (pingResult.success && pingResult.output.trim() === 'PONG') {
          return true;
        }
        
        if (attempt < 3) {
          await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1s between retries
        }
      } catch (error) {
        // Continue to next attempt
      }
    }

    return false;
  }

  /**
   * Create data directories for all Redis instances
   * @returns {Promise<void>}
   */
  async createDataDirectories() {
    console.log('📁 Creating volume directories...');
    
    const redisConfig = this.configLoader.getRedisConfig();
    
    for (let i = 1; i <= redisConfig.instanceCount; i++) {
      const dirPath = path.resolve(`${redisConfig.dataPath}/redis-${i}`);
      
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true, mode: 0o755 });
        console.log(`   ✅ Created ${dirPath}`);
      } else {
        console.log(`   ℹ️  Directory already exists: ${dirPath}`);
      }
    }
  }

  /**
   * Execute docker command
   * @param {Array} args - Docker command arguments
   * @returns {Promise<Object>} Command result
   */
  async executeDockerCmd(args) {
    return new Promise((resolve) => {
      const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] });
      
      let stdout = '';
      let stderr = '';
      
      child.stdout.on('data', (data) => {
        stdout += data.toString();
      });
      
      child.stderr.on('data', (data) => {
        stderr += data.toString();
      });
      
      child.on('close', (code) => {
        resolve({
          success: code === 0,
          output: stdout.trim(),
          error: stderr.trim(),
          exitCode: code
        });
      });
      
      child.on('error', (error) => {
        resolve({
          success: false,
          output: '',
          error: error.message,
          exitCode: -1
        });
      });
    });
  }

  /**
   * Get instance names and ports from configuration
   * @returns {Array} Array of {name, containerName, port} objects
   */
  getInstanceInfo() {
    const redisConfig = this.configLoader.getRedisConfig();
    const instances = [];
    
    for (let i = 1; i <= redisConfig.instanceCount; i++) {
      instances.push({
        name: `redis-${i}`,
        containerName: `redis-instance-${i}`,
        port: redisConfig.startingPort + i - 1
      });
    }
    
    return instances;
  }
}

// CLI execution
if (require.main === module) {
  const helper = new BootstrapHelper();
  const command = process.argv[2];
  
  if (command === 'createdir') {
    helper.createDataDirectories().catch(console.error);
  } else {
    // Default: check health and exit with appropriate code
    helper.checkAllInstancesHealth()
      .then(results => {
        const allHealthy = Object.values(results).every(healthy => healthy === true);
        process.exit(allHealthy ? 0 : 1);
      })
      .catch(error => {
        console.error(error);
        process.exit(1);
      });
  }
}

module.exports = BootstrapHelper;