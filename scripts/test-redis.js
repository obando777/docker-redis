#!/usr/bin/env node

const { spawn } = require('child_process');
const net = require('net');
const ConfigLoader = require('./config-loader');

/**
 * Redis testing utility
 */
class RedisTestRunner {
  constructor() {
    this.configLoader = new ConfigLoader();
  }

  /**
   * Run tests on all configured Redis instances
   */
  async runAllTests() {
    console.log('🧪 Testing all Redis instances...');
    console.log('==============================');
    
    const redisConfig = this.configLoader.getRedisConfig();
    let failed = 0;
    
    for (let i = 1; i <= redisConfig.instanceCount; i++) {
      const port = redisConfig.startingPort + i - 1;
      console.log('');
      console.log(`Testing Redis instance ${i} on localhost:${port}...`);
      
      try {
        const success = await this.testInstance('localhost', port);
        if (!success) {
          failed++;
        }
      } catch (error) {
        console.log(`❌ Test failed: ${error.message}`);
        failed++;
      }
    }
    
    console.log('');
    console.log('==============================');
    if (failed === 0) {
      console.log('✅ All Redis instances are healthy');
      return true;
    } else {
      console.log(`❌ ${failed} Redis instances failed tests`);
      return false;
    }
  }

  /**
   * Test a single Redis instance
   * @param {string} host - Redis host
   * @param {number} port - Redis port
   * @param {number} timeout - Connection timeout
   * @returns {Promise<boolean>} Test result
   */
  async testInstance(host, port, timeout = 5) {
    // Test connection
    if (!(await this.testConnection(host, port, timeout))) {
      console.log(`❌ Connection failed: ${host}:${port} is not reachable`);
      return false;
    }
    
    console.log(`✅ Connection successful: ${host}:${port} is reachable`);
    
    // Test Redis operations if redis-cli is available
    try {
      if (!(await this.testOperations(host, port, timeout))) {
        return false;
      }
      
      console.log(`✅ All tests passed for ${host}:${port}`);
      return true;
      
    } catch (error) {
      console.log('⚠️  redis-cli not found. Only connection test performed.');
      console.log('Install redis-cli for full testing: brew install redis (macOS) or apt-get install redis-tools (Ubuntu)');
      return true; // Connection test passed, that's sufficient
    }
  }

  /**
   * Test Redis connection
   * @param {string} host - Redis host
   * @param {number} port - Redis port
   * @param {number} timeout - Connection timeout
   * @returns {Promise<boolean>} Connection success
   */
  async testConnection(host, port, timeout) {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      
      const timeoutId = setTimeout(() => {
        socket.destroy();
        resolve(false);
      }, timeout * 1000);
      
      socket.connect(port, host, () => {
        clearTimeout(timeoutId);
        socket.destroy();
        resolve(true);
      });
      
      socket.on('error', () => {
        clearTimeout(timeoutId);
        socket.destroy();
        resolve(false);
      });
    });
  }

  /**
   * Test Redis operations using redis-cli
   * @param {string} host - Redis host
   * @param {number} port - Redis port
   * @param {number} timeout - Command timeout
   * @returns {Promise<boolean>} Operations success
   */
  async testOperations(host, port, timeout) {
    console.log('Testing Redis operations...');
    
    // Test PING
    const pingResult = await this.executeRedisCmd(['-h', host, '-p', port.toString(), '--connect-timeout', timeout.toString(), 'ping']);
    if (!pingResult.success || pingResult.output.trim() !== 'PONG') {
      console.log('❌ PING failed');
      return false;
    }
    console.log('✅ PING successful');
    
    // Test write operation
    const testKey = `redis_test_${Date.now()}`;
    const testValue = `test_${Date.now()}`;
    
    const setResult = await this.executeRedisCmd(['-h', host, '-p', port.toString(), '--connect-timeout', timeout.toString(), 'set', testKey, testValue]);
    if (!setResult.success || setResult.output.trim() !== 'OK') {
      console.log('❌ WRITE operation failed');
      return false;
    }
    console.log('✅ WRITE operation successful');
    
    // Test read operation
    const getResult = await this.executeRedisCmd(['-h', host, '-p', port.toString(), '--connect-timeout', timeout.toString(), 'get', testKey]);
    if (!getResult.success || getResult.output.trim() !== testValue) {
      console.log('❌ READ operation failed');
      return false;
    }
    console.log('✅ READ operation successful');
    
    // Cleanup test key
    await this.executeRedisCmd(['-h', host, '-p', port.toString(), '--connect-timeout', timeout.toString(), 'del', testKey]);
    
    return true;
  }

  /**
   * Execute redis-cli command
   * @param {Array} args - Command arguments
   * @returns {Promise<Object>} Command result
   */
  async executeRedisCmd(args) {
    return new Promise((resolve) => {
      const child = spawn('redis-cli', args, { stdio: ['pipe', 'pipe', 'pipe'] });
      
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
        // redis-cli not found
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
  const tester = new RedisTestRunner();
  tester.runAllTests().catch(console.error);
}

module.exports = RedisTestRunner;