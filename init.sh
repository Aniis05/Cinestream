#!/bin/bash

# --- Color Definitions ---
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}================================================================${NC}"
echo -e "${CYAN} CineStream Platform Initialization Script${NC}"
echo -e "${BLUE}================================================================${NC}"

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${RED}Error: Docker is not running or not found.${NC}"
    echo "Please start Docker Desktop and run this script again."
    exit 1
fi

echo -e "${GREEN}✓ Docker is running.${NC}"

# Determine which docker compose command to use
if docker compose version > /dev/null 2>&1; then
    DOCKER_COMPOSE="docker compose"
elif docker-compose version > /dev/null 2>&1; then
    DOCKER_COMPOSE="docker-compose"
else
    echo -e "${RED}Error: Neither 'docker compose' nor 'docker-compose' found.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Using: $DOCKER_COMPOSE${NC}"

# --- Environment Setup Functions ---

create_env_if_missing() {
    local file=$1
    local content=$2
    if [ ! -f "$file" ]; then
        echo -e "${YELLOW}Creating $file...${NC}"
        echo "$content" > "$file"
    else
        echo -e "${BLUE}ℹ $file already exists, skipping.${NC}"
    fi
}

# --- Service Environment Configuration ---

# Auth Service
create_env_if_missing "services/auth-service/.env" "PORT=4001
NODE_ENV=production
JWT_SECRET=$(openssl rand -hex 32 2>/dev/null || echo 'fixed-secret-key-for-cinestream-123')
MONGO_URI=mongodb://mongodb:27017/cinestream_auth
RABBITMQ_URL=amqp://rabbitmq:5672
BOOTSTRAP_ADMIN_EMAIL=admin@cinestream.com
BOOTSTRAP_ADMIN_PASSWORD=AdminPassword123!
"

# User Service
create_env_if_missing "services/user-service/.env" "PORT=4002
NODE_ENV=production
MONGO_URI=mongodb://mongodb:27017/cinestream_users
RABBITMQ_URL=amqp://rabbitmq:5672
AUTH_SERVICE_URL=http://auth-service:4001
INTERACTION_SERVICE_URL=http://interaction-service:4004
CONTENT_SERVICE_URL=http://content-service:4003
"

# Content Service
create_env_if_missing "services/content-service/.env" "PORT=4003
NODE_ENV=production
MONGO_URI=mongodb://mongodb:27017/cinestream_content
REDIS_URL=redis://redis:6379
TMDB_API_KEY=your_tmdb_v3_api_key_here
AUTH_SERVICE_URL=http://auth-service:4001
"

# Interaction Service
create_env_if_missing "services/interaction-service/.env" "PORT=4004
NODE_ENV=production
MONGO_URI=mongodb://mongodb:27017/cinestream_interactions
RABBITMQ_URL=amqp://rabbitmq:5672
AUTH_SERVICE_URL=http://auth-service:4001
"

# Notification Service
create_env_if_missing "services/notification-service/.env" "PORT=4005
NODE_ENV=production
RABBITMQ_URL=amqp://rabbitmq:5672
USER_SERVICE_URL=http://user-service:4002
AUTH_SERVICE_URL=http://auth-service:4001
"

# API Gateway
create_env_if_missing "services/api-gateway/.env" "PORT=3000
NODE_ENV=production
FRONTEND_URL=http://frontend:3000
AUTH_SERVICE_URL=http://auth-service:4001
USER_SERVICE_URL=http://user-service:4002
CONTENT_SERVICE_URL=http://content-service:4003
INTERACTION_SERVICE_URL=http://interaction-service:4004
NOTIFICATION_SERVICE_URL=http://notification-service:4005
"

# Frontend
# Note: Browser needs http://localhost:3001 to reach the gateway via host mapping
create_env_if_missing "frontend/.env" "NEXT_PUBLIC_BACKEND_URL=http://localhost:3001
"

echo -e "${BLUE}----------------------------------------------------------------${NC}"

# --- TMDB Key Check ---
if grep -q "your_tmdb_v3_api_key_here" "services/content-service/.env"; then
    echo -e "${YELLOW}⚠️  Warning: No TMDB API Key found in services/content-service/.env${NC}"
    echo "Content will not load from external sources until you provide a key."
fi

# --- Execution ---
echo -e "${BLUE}Starting Docker containers... (this may take a few minutes)${NC}"
$DOCKER_COMPOSE down --remove-orphans
$DOCKER_COMPOSE up --build -d

echo -e "${BLUE}================================================================${NC}"
echo -e "${GREEN} CineStream is now starting up!${NC}"
echo -e "${BLUE}================================================================${NC}"
echo -e "${YELLOW}Please wait ~30 seconds for all services to initialize.${NC}"
echo ""
echo -e "${CYAN}Access Links:${NC}"
echo -e "  ➜ Frontend:     ${BLUE}http://localhost:3000${NC}"
echo -e "  ➜ API Gateway:  ${BLUE}http://localhost:3001${NC}"
echo ""
echo -e "${CYAN}Admin Credentials:${NC}"
echo -e "  ➜ User: ${WHITE}admin@cinestream.com${NC}"
echo -e "  ➜ Pass: ${WHITE}AdminPassword123!${NC}"
echo -e "${BLUE}================================================================${NC}"
