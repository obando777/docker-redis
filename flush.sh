#!/bin/bash

set -e

show_usage() {
    echo "🗑️  Redis Flush Script"
    echo "===================="
    echo ""
    echo "Usage: $0 [OPTION]"
    echo ""
    echo "Options:"
    echo "  all       Flush all Redis instances"
    echo "  1         Flush Redis instance 1 (port 6379)"
    echo "  2         Flush Redis instance 2 (port 6380)"
    echo "  3         Flush Redis instance 3 (port 6381)"
    echo "  help      Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 all    # Flush all instances"
    echo "  $0 1      # Flush only instance 1"
    echo ""
}

flush_instance() {
    local instance=$1
    local container_name="redis-instance-$instance"
    local port=""
    
    case $instance in
        1) port="6379" ;;
        2) port="6380" ;;
        3) port="6381" ;;
    esac
    
    echo "🔄 Flushing Redis instance $instance (port $port)..."
    
    if docker ps --format "table {{.Names}}" | grep -q "^$container_name$"; then
        docker exec $container_name redis-cli FLUSHALL
        echo "✅ Redis instance $instance flushed successfully"
    else
        echo "❌ Redis instance $instance is not running"
        return 1
    fi
}

flush_all() {
    echo "🔄 Flushing all Redis instances..."
    echo ""
    
    local success_count=0
    
    for i in 1 2 3; do
        if flush_instance $i; then
            ((success_count++))
        fi
        echo ""
    done
    
    echo "✅ Flushed $success_count out of 3 Redis instances"
}

# Main logic
case "${1:-help}" in
    "all")
        flush_all
        ;;
    "1"|"2"|"3")
        flush_instance $1
        ;;
    "help"|"--help"|"-h")
        show_usage
        ;;
    *)
        echo "❌ Invalid option: $1"
        echo ""
        show_usage
        exit 1
        ;;
esac