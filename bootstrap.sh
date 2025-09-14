#!/bin/bash

set -e

cd /Users/obando/docker-redis

node scripts/generate-compose.js

# Check if all services are running and healthy using Node.js helper
if node scripts/bootstrap.js >/dev/null 2>&1; then
    echo ""
    echo "🎉 All Redis services are running and healthy!"
    echo "No bootstrap required."
    exit 0
fi

echo ""
echo "🔧 Bootstrap Redis Multi-Instance Setup"
echo "======================================"

# Create data directories using Node.js helper
node scripts/bootstrap.js createdir 2>/dev/null || {
    echo "📁 Creating volume directories..."
    mkdir -p data/redis-1 data/redis-2 data/redis-3
    echo "🔐 Setting permissions..."
    chmod 755 data/redis-1 data/redis-2 data/redis-3
}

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

