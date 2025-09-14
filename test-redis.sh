#!/bin/bash

test_redis_port() {
    local host=${1:-localhost}
    local port=${2:-6379}
    local timeout=${3:-5}
    
    echo "Testing Redis on ${host}:${port}..."
    
    # Test connection
    if ! bash -c "exec 3<>/dev/tcp/${host}/${port} && exec 3<&- && exec 3>&-" 2>/dev/null; then
        echo "❌ Connection failed: ${host}:${port} is not reachable"
        return 1
    fi
    
    echo "✅ Connection successful: ${host}:${port} is reachable"
    
    # Test Redis commands using redis-cli if available
    if command -v redis-cli >/dev/null 2>&1; then
        echo "Testing Redis operations..."
        
        # Test PING
        if redis-cli -h $host -p $port --connect-timeout $timeout ping >/dev/null 2>&1; then
            echo "✅ PING successful"
        else
            echo "❌ PING failed"
            return 1
        fi
        
        # Test write operation
        test_key="redis_test_$(date +%s)"
        test_value="test_$(date +%s)"
        
        if redis-cli -h $host -p $port --connect-timeout $timeout set $test_key $test_value >/dev/null 2>&1; then
            echo "✅ WRITE operation successful"
        else
            echo "❌ WRITE operation failed"
            return 1
        fi
        
        # Test read operation
        if redis-cli -h $host -p $port --connect-timeout $timeout get $test_key >/dev/null 2>&1; then
            echo "✅ READ operation successful"
        else
            echo "❌ READ operation failed"
            return 1
        fi
        
        # Cleanup test key
        redis-cli -h $host -p $port --connect-timeout $timeout del $test_key >/dev/null 2>&1
        
        echo "✅ All tests passed for ${host}:${port}"
        return 0
    else
        echo "⚠️  redis-cli not found. Only connection test performed."
        echo "Install redis-cli for full testing: brew install redis (macOS) or apt-get install redis-tools (Ubuntu)"
        return 0
    fi
}

# Main script
if [ $# -eq 0 ]; then
    echo "Usage: $0 [host] [port] [timeout]"
    echo "       $0 all                    # Test all local Redis instances"
    echo ""
    echo "Examples:"
    echo "  $0 localhost 6379           # Test single instance"
    echo "  $0 localhost 6379 10        # Test with 10s timeout"
    echo "  $0 all                      # Test ports 6379, 6380, 6381"
    exit 1
fi

if [ "$1" = "all" ]; then
    # Use Node.js script for dynamic testing
    if command -v node >/dev/null 2>&1; then
        node scripts/test-redis.js
        exit $?
    else
        echo "Node.js not found, falling back to hardcoded test..."
        echo "Testing all Redis instances..."
        echo "=============================="
        
        failed=0
        for port in 6379 6380 6381; do
            echo ""
            if ! test_redis_port localhost $port; then
                failed=1
            fi
        done
        
        echo ""
        echo "=============================="
        if [ $failed -eq 0 ]; then
            echo "✅ All Redis instances are healthy"
        else
            echo "❌ Some Redis instances failed tests"
            exit 1
        fi
    fi
else
    test_redis_port $1 $2 $3
fi