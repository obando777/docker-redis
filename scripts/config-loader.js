#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

/**
 * Configuration loader and validator
 */
class ConfigLoader {
  constructor(configPath = './config.json') {
    this.configPath = configPath;
    this.config = null;
  }

  /**
   * Load and validate configuration
   * @returns {Object} Validated configuration object
   */
  load() {
    try {
      const configFile = path.resolve(this.configPath);
      if (!fs.existsSync(configFile)) {
        throw new Error(`Configuration file not found: ${configFile}`);
      }

      const configData = fs.readFileSync(configFile, 'utf8');
      this.config = JSON.parse(configData);

      if (!this.validate(this.config)) {
        throw new Error('Configuration validation failed');
      }

      return this.config;
    } catch (error) {
      console.error('❌ Failed to load configuration:', error.message);
      process.exit(1);
    }
  }

  /**
   * Validate configuration schema
   * @param {Object} config - Configuration to validate
   * @returns {boolean} True if valid
   */
  validate(config) {
    if (!config || typeof config !== 'object') {
      console.error('❌ Configuration must be an object');
      return false;
    }

    if (!config.redis || typeof config.redis !== 'object') {
      console.error('❌ Configuration must have a "redis" section');
      return false;
    }

    const redis = config.redis;

    // Validate instanceCount
    if (!Number.isInteger(redis.instanceCount) || redis.instanceCount < 1 || redis.instanceCount > 50) {
      console.error('❌ instanceCount must be an integer between 1 and 50');
      return false;
    }

    // Validate startingPort
    if (!Number.isInteger(redis.startingPort) || redis.startingPort < 1024 || redis.startingPort > 65535) {
      console.error('❌ startingPort must be an integer between 1024 and 65535');
      return false;
    }

    // Check for port conflicts
    const endPort = redis.startingPort + redis.instanceCount - 1;
    if (endPort > 65535) {
      console.error('❌ Port range exceeds maximum (65535). Reduce instanceCount or startingPort');
      return false;
    }

    // Validate required string fields
    const requiredStrings = ['image', 'network', 'dataPath'];
    for (const field of requiredStrings) {
      if (!redis[field] || typeof redis[field] !== 'string' || redis[field].trim() === '') {
        console.error(`❌ ${field} must be a non-empty string`);
        return false;
      }
    }

    // Validate persistence section
    if (redis.persistence && typeof redis.persistence !== 'object') {
      console.error('❌ persistence must be an object');
      return false;
    }

    return true;
  }

  /**
   * Get Redis configuration
   * @returns {Object} Redis configuration section
   */
  getRedisConfig() {
    if (!this.config) {
      this.load();
    }
    return this.config.redis;
  }
}

module.exports = ConfigLoader;