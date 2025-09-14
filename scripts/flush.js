#!/usr/bin/env node

const { spawn } = require('child_process');
const readline = require('readline');
const ConfigLoader = require('./config-loader');

/**
 * Redis data flushing utility
 */
class RedisFlushUtil {
  constructor() {
    this.configLoader = new ConfigLoader();
  }

  /**
   * Flush all Redis instances
   * @param {boolean} confirm - Skip confirmation prompt if true
   */
  async flushAllInstances(confirm = false) {
    console.log('🗑️  Flushing all Redis instances...');
    
    const redisConfig = this.configLoader.getRedisConfig();
    
    // Prompt for confirmation if not provided
    if (!confirm) {
      const message = `This will PERMANENTLY DELETE ALL DATA from ${redisConfig.instanceCount} Redis instances. Are you sure?`;
      const userConfirmed = await this.promptConfirmation(message);
      if (!userConfirmed) {
        console.log('❌ Operation cancelled');
        return;
      }
    }
    
    console.log(`🗑️  Proceeding to flush ${redisConfig.instanceCount} instances...`);
    
    let failed = 0;
    for (let i = 1; i <= redisConfig.instanceCount; i++) {
      const port = redisConfig.startingPort + i - 1;
      console.log(`Flushing Redis instance ${i} (localhost:${port})...`);
      
      try {
        const success = await this.flushInstance('localhost', port);
        if (success) {
          console.log(`✅ Redis instance ${i} flushed successfully`);
        } else {
          console.log(`❌ Failed to flush Redis instance ${i}`);
          failed++;
        }
      } catch (error) {
        console.log(`❌ Error flushing Redis instance ${i}: ${error.message}`);
        failed++;
      }
    }
    
    if (failed === 0) {
      console.log('✅ All Redis instances flushed successfully');
    } else {
      console.log(`❌ ${failed} instances failed to flush`);
      process.exit(1);
    }
  }

  /**
   * Flush a single Redis instance
   * @param {string} host - Redis host
   * @param {number} port - Redis port
   * @returns {Promise<boolean>} Flush success
   */
  async flushInstance(host, port) {
    try {
      const result = await this.executeFlushCommand(host, port);
      return result.success && result.output.trim() === 'OK';
    } catch (error) {
      console.error(`Error executing FLUSHALL on ${host}:${port}: ${error.message}`);
      return false;
    }
  }

  /**
   * Prompt user for confirmation
   * @param {string} message - Confirmation message
   * @returns {Promise<boolean>} User confirmation
   */
  async promptConfirmation(message) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    return new Promise((resolve) => {
      rl.question(`⚠️  ${message} (y/N): `, (answer) => {
        rl.close();
        resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes');
      });
    });
  }

  /**
   * Execute redis-cli FLUSHALL command
   * @param {string} host - Redis host
   * @param {number} port - Redis port
   * @returns {Promise<Object>} Command result
   */
  async executeFlushCommand(host, port) {
    return new Promise((resolve) => {
      const child = spawn('redis-cli', ['-h', host, '-p', port.toString(), 'FLUSHALL'], {
        stdio: ['pipe', 'pipe', 'pipe']
      });
      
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
}

// CLI execution
if (require.main === module) {
  const flusher = new RedisFlushUtil();
  const confirm = process.argv.includes('--yes') || process.argv.includes('-y');
  flusher.flushAllInstances(confirm).catch(console.error);
}

module.exports = RedisFlushUtil;