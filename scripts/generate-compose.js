#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const ConfigLoader = require('./config-loader');

/**
 * Docker Compose generator for Redis multi-instance setup
 */
class ComposeGenerator {
  constructor() {
    this.configLoader = new ConfigLoader();
  }

  /**
   * Generate docker-compose.yml from configuration
   */
  generate() {
    console.log('🔧 Generating docker-compose.yml from config...');
    
    try {
      const config = this.configLoader.load();
      const redisConfig = config.redis;

      console.log(`📊 Generating ${redisConfig.instanceCount} Redis instances starting from port ${redisConfig.startingPort}`);

      // Create data directories first
      this.createDataDirectories(redisConfig);

      // Generate compose structure
      const composeStructure = this.generateComposeStructure(redisConfig);

      // Write to file
      this.writeComposeFile(composeStructure);

      console.log('✅ docker-compose.yml generated successfully');
      console.log(`🚀 Run 'docker-compose up -d' to start ${redisConfig.instanceCount} Redis instances`);

    } catch (error) {
      console.error('❌ Failed to generate docker-compose.yml:', error.message);
      process.exit(1);
    }
  }

  /**
   * Generate Redis service definition
   * @param {number} instanceNumber - Instance number (1-based)
   * @param {Object} redisConfig - Redis configuration
   * @returns {Object} Service definition
   */
  generateRedisService(instanceNumber, redisConfig) {
    const port = redisConfig.startingPort + instanceNumber - 1;
    const serviceName = `redis-${instanceNumber}`;
    const containerName = `redis-instance-${instanceNumber}`;
    const dataPath = `${redisConfig.dataPath}/redis-${instanceNumber}`;

    const service = {
      image: redisConfig.image,
      container_name: containerName,
      ports: [`${port}:6379`],
      volumes: [`${dataPath}:/data`],
      restart: 'always',
      networks: [redisConfig.network]
    };

    // Add Redis command with persistence if enabled
    if (redisConfig.persistence?.enabled) {
      const commands = ['redis-server'];
      if (redisConfig.persistence.appendOnly) {
        commands.push('--appendonly', 'yes');
      }
      service.command = commands.join(' ');
    }

    return service;
  }

  /**
   * Generate complete compose structure
   * @param {Object} redisConfig - Redis configuration
   * @returns {Object} Complete docker-compose structure
   */
  generateComposeStructure(redisConfig) {
    const structure = {
      version: '3.8',
      networks: {
        [redisConfig.network]: {
          driver: 'bridge'
        }
      },
      services: {}
    };

    // Generate services for each Redis instance
    for (let i = 1; i <= redisConfig.instanceCount; i++) {
      const serviceName = `redis-${i}`;
      structure.services[serviceName] = this.generateRedisService(i, redisConfig);
    }

    return structure;
  }

  /**
   * Write compose structure to YAML file
   * @param {Object} composeStructure - Complete compose structure
   */
  writeComposeFile(composeStructure) {
    const yamlContent = this.objectToYaml(composeStructure);
    const outputPath = path.resolve('./docker-compose.yml');
    
    fs.writeFileSync(outputPath, yamlContent, 'utf8');
    console.log(`📝 Written docker-compose.yml to ${outputPath}`);
  }

  /**
   * Convert object to YAML format (simple implementation)
   * @param {Object} obj - Object to convert
   * @param {number} indent - Current indentation level
   * @returns {string} YAML string
   */
  objectToYaml(obj, indent = 0) {
    const spaces = '  '.repeat(indent);
    let yaml = '';

    for (const [key, value] of Object.entries(obj)) {
      if (value === null || value === undefined) {
        yaml += `${spaces}${key}: null\n`;
      } else if (typeof value === 'string') {
        // Quote strings that need quoting
        const needsQuotes = /[:\[\]{}|>]/.test(value) || /^\d/.test(value);
        yaml += `${spaces}${key}: ${needsQuotes ? `"${value}"` : value}\n`;
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        yaml += `${spaces}${key}: ${value}\n`;
      } else if (Array.isArray(value)) {
        yaml += `${spaces}${key}:\n`;
        for (const item of value) {
          if (typeof item === 'string') {
            yaml += `${spaces}  - ${item}\n`;
          } else {
            yaml += `${spaces}  - ${this.objectToYaml(item, indent + 2).trim()}\n`;
          }
        }
      } else if (typeof value === 'object') {
        yaml += `${spaces}${key}:\n`;
        yaml += this.objectToYaml(value, indent + 1);
      }
    }

    return yaml;
  }

  /**
   * Create data directories for Redis instances
   * @param {Object} redisConfig - Redis configuration
   */
  createDataDirectories(redisConfig) {
    console.log('📁 Creating volume directories...');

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
}

// CLI execution
if (require.main === module) {
  const generator = new ComposeGenerator();
  generator.generate();
}

module.exports = ComposeGenerator;