#!/bin/bash

# Docker Compose Helper Script for AI Harness

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}================================${NC}"
echo -e "${GREEN}  AI Harness Docker Manager   ${NC}"
echo -e "${GREEN}================================${NC}"
echo ""

# Function to check if .env file exists
check_env() {
    if [ ! -f .env ]; then
        echo -e "${YELLOW}Warning: .env file not found${NC}"
        echo "Creating from .env.docker..."
        cp .env.docker .env
        echo -e "${YELLOW}Please edit .env and add your API keys before running${NC}"
        echo ""
    fi
}

# Function to display usage
usage() {
    echo "Usage: ./docker.sh [command]"
    echo ""
    echo "Commands:"
    echo "  up        - Start production services (detached)"
    echo "  dev       - Start development services (with hot reload)"
    echo "  down      - Stop all services"
    echo "  build     - Build production images"
    echo "  logs      - View logs from all services"
    echo "  logs-app  - View app logs only"
    echo "  logs-stdb - View SpacetimeDB logs only"
    echo "  shell     - Open shell in app container"
    echo "  clean     - Remove all containers, volumes, and images"
    echo "  status    - Show status of services"
    echo ""
    echo "Examples:"
    echo "  ./docker.sh dev       # Start development environment"
    echo "  ./docker.sh up        # Start production environment"
    echo "  ./docker.sh logs      # View all logs"
    echo "  ./docker.sh down      # Stop everything"
    echo ""
}

# Main command handler
case "${1:-}" in
    up)
        check_env
        echo -e "${GREEN}Starting production services...${NC}"
        docker-compose up -d
        echo ""
        echo -e "${GREEN}Services started!${NC}"
        echo "  - App: http://localhost:3001"
        echo "  - SpacetimeDB: ws://localhost:3000"
        echo ""
        echo "Run './docker.sh logs' to view logs"
        ;;
    
    dev)
        check_env
        echo -e "${GREEN}Starting development services...${NC}"
        docker-compose -f docker-compose.dev.yml up
        echo ""
        echo -e "${GREEN}Development services running!${NC}"
        echo "  - App: http://localhost:3001 (with hot reload)"
        echo "  - SpacetimeDB: ws://localhost:3000"
        echo ""
        ;;
    
    down)
        echo -e "${YELLOW}Stopping all services...${NC}"
        docker-compose down
        docker-compose -f docker-compose.dev.yml down
        echo -e "${GREEN}All services stopped${NC}"
        ;;
    
    build)
        check_env
        echo -e "${GREEN}Building production images...${NC}"
        docker-compose build --no-cache
        echo -e "${GREEN}Build complete!${NC}"
        ;;
    
    logs)
        echo -e "${GREEN}Showing logs (Ctrl+C to exit)...${NC}"
        docker-compose logs -f
        ;;
    
    logs-app)
        echo -e "${GREEN}Showing app logs (Ctrl+C to exit)...${NC}"
        docker-compose logs -f app
        ;;
    
    logs-stdb)
        echo -e "${GREEN}Showing SpacetimeDB logs (Ctrl+C to exit)...${NC}"
        docker-compose logs -f spacetimedb
        ;;
    
    shell)
        echo -e "${GREEN}Opening shell in app container...${NC}"
        docker-compose exec app /bin/sh
        ;;
    
    clean)
        echo -e "${RED}WARNING: This will remove all containers, volumes, and images!${NC}"
        read -p "Are you sure? (y/N) " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            echo -e "${YELLOW}Cleaning up...${NC}"
            docker-compose down -v
            docker-compose -f docker-compose.dev.yml down -v
            docker system prune -f
            echo -e "${GREEN}Cleanup complete!${NC}"
        else
            echo "Cancelled"
        fi
        ;;
    
    status)
        echo -e "${GREEN}Service Status:${NC}"
        docker-compose ps
        echo ""
        echo -e "${GREEN}Container Status:${NC}"
        docker ps --filter "name=ai-harness"
        ;;
    
    help|--help|-h|"")
        usage
        ;;
    
    *)
        echo -e "${RED}Unknown command: $1${NC}"
        usage
        exit 1
        ;;
esac
