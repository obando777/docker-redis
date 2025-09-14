#!/bin/bash

set -e

cd /Users/obando/docker-redis

echo "🔧 Bootstrap Redis Multi-Instance Setup"
echo "======================================"

# Create data directories for each Redis instance
echo "📁 Creating volume directories..."
mkdir -p data/redis-1
mkdir -p data/redis-2
mkdir -p data/redis-3

# Set proper permissions
echo "🔐 Setting permissions..."
chmod 755 data/redis-1 data/redis-2 data/redis-3

# Stop and remove existing containers if they exist
echo "🛑 Stopping existing containers..."
docker-compose down --remove-orphans 2>/dev/null || true

# Pull latest Redis image
echo "📥 Pulling Redis image..."
docker-compose pull

# Start the Redis instances
echo "🚀 Starting Redis instances..."
docker-compose up -d

# Wait for containers to be ready
echo "⏳ Waiting for Redis instances to be ready..."
sleep 5

