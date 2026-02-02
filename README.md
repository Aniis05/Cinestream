# CineStream - Microservices Streaming Platform

CineStream is a sophisticated, production-grade microservices-based streaming platform built with **Node.js**, **Express**, **Next.js**, and **Docker**. It features real-time notifications, personalized recommendations, and a robust admin dashboard.

---

## Quick Start

To get the entire platform up and running with a single command, use the provided initialization script.

### Prerequisites
* **Docker Desktop** (Running)
* **Node.js 18+** (Optional, only if running services locally)
* **Bash environment** (Git Bash, WSL, or Linux/macOS terminal)
* **TMDB API Key** (Required for accessing movie and series data)

#### TMDB API Key Setup
To obtain a TMDB API key:
1. Visit [The Movie Database (TMDB)](https://www.themoviedb.org/).
2. Create a free account or log in to your existing account.
3. Navigate to your account settings by clicking on your profile picture and selecting "Settings".
4. Go to the "API" section in the left sidebar.
5. Click on "Create" or "Request an API Key" if you haven't already.
6. Fill out the application form (select "Developer" for personal use).
7. Once approved, copy "API Read Access Token" (CineStream uses v3 of the api).

### Installation & Run
1. Open your terminal in the project root.
2. Run the initialization script:
   ```bash
   chmod +x init.sh
   ./init.sh
   ```
3. **Wait about 30-60 seconds** for all services (Database, RabbitMQ, Redis) to fully initialize.

### Accessing the Platform
* **Frontend:** [http://localhost:3000](http://localhost:3000)
* **API Gateway:** [http://localhost:3001](http://localhost:3001)

### Default Admin Credentials
* **Email:** `admin@cinestream.com`
* **Password:** `AdminPassword123!`

---

## Architecture Overview

The project is divided into several specialized microservices that communicate via REST APIs and RabbitMQ events.

### Core Services
| Service | Port | Description |
| :--- | :--- | :--- |
| **API Gateway** | 3001 | The entry point for the frontend, handles routing and aggregation. |
| **Auth Service** | 4001 | Manages users, JWT authentication, and site settings. |
| **User Service** | 4002 | Handles user profiles, watchlists, and "Continue Watching" progress. |
| **Content Service** | 4003 | Integrates with **TMDB API** to provide movies, series, and metadata. |
| **Interaction Service** | 4004 | Manages comments, likes, and ratings. |
| **Notification Service** | 4005 | Real-time SSE notifications for likes, comments, and system updates. |

### Infrastructure
* **MongoDB:** Primary database for all services.
* **Redis:** Caching layer for TMDB API results and system metrics.
* **RabbitMQ:** Event bus for inter-service communication (e.g., notifying users of new comments).

---

## API Documentation

Each microservice provides Swagger/OpenAPI documentation accessible at their respective `/docs` endpoints:

- **API Gateway:** [http://localhost:3001/docs](http://localhost:3001/docs) (links to all services)
- **Auth Service:** [http://localhost:4001/docs](http://localhost:4001/docs)
- **User Service:** [http://localhost:4002/docs](http://localhost:4002/docs)
- **Content Service:** [http://localhost:4003/docs](http://localhost:4003/docs)
- **Interaction Service:** [http://localhost:4004/docs](http://localhost:4004/docs)
- **Notification Service:** [http://localhost:4005/docs](http://localhost:4005/docs)

The API Gateway's `/docs` page provides a centralized hub to access all service documentations.

---

## Configuration & Customization

The initialization script automatically creates `.env` files for all services with default values. However, **to see live movie and series content**, you must provide a valid TMDB API Key.\
**Recommanded** create .env in content-service copy variables from .env.example and put your valid TMDB API key. it is also recommanded to repeat the same steps for the other services if you need to adjust configurations like the PORT ..ect\
**Important:** If you skip the step above (Recommanded) the init script will still create the .env of this service and the other ones, you should manually update the TMDB API key in the content service configuration.

1. The init script creates `services/content-service/.env` with all necessary variables
2. Edit `services/content-service/.env` and update the `TMDB_API_KEY`:
   ```env
   TMDB_API_KEY=your_actual_tmdb_v3_api_key_here
   ```
3. Restart the content service: `docker compose restart content-service`

Without a valid TMDB API key, the platform will show "Error in Loading Content".

---

## Deployment

CineStream can be deployed to any platform that supports Docker Compose. Alternatively, follow the detailed guide below for deploying to Railway.

### Docker Compose Deployment

To deploy using Docker Compose on a production platform:

1. Ensure Docker and Docker Compose are available on your deployment platform.
2. Clone the repository and navigate to the project root.
3. Run `docker compose up -d` to start all services.
4. Configure environment variables as needed (see Configuration & Customization section).
5. Access the frontend at the platform's assigned URL for port 3000, and API Gateway at port 3001.

## Troubleshooting

**1. Containers fail to start:**
Ensure no other processes are using the required ports (3000, 3001, 4001-4005).

**2. Content is not loading:**
Verify your `TMDB_API_KEY` in `services/content-service/.env`. Check logs with:
`docker compose logs content-service`

**3. Notifications are not appearing:**
The system uses **Server-Sent Events (SSE)**. Ensure your browser isn't blocking persistent connections and that RabbitMQ is healthy:
`docker compose logs notification-service`

**4. Resetting the database:**
To start fresh, run:
`docker compose down -v` (Warning: This deletes all data)

---

## Development Commands
* **View all logs:** `docker compose logs -f`
* **Stop everything:** `docker compose down`
* **Rebuild a specific service:** `docker compose up --build -d <service-name>`

---

### Railway Deployment

Railway is a platform that supports deploying containerized applications. Follow these steps to deploy CineStream on Railway:

1. **Connect to Railway:** Sign up or log in to [Railway](https://railway.app) and connect your GitHub account.
2. **Create a New Project:** Click "New Project" and select "Deploy from GitHub repo". Choose your CineStream repository.
3. **Select Branch:** Ensure you select the `railway-deployment` branch, as Railway does not support shared folders, and this branch copies the shared middlewares into each service.
4. **Create Infrastructure Services:**
   - Add a **MongoDB** instance.
   - Add a **Redis** instance.
   - Add a **RabbitMQ** instance.
5. **Create Application Services:**
   - Add services for each microservice: `api-gateway`, `auth-service`, `content-service`, `interaction-service`, `notification-service`, `user-service`.
   - Add a service for the `frontend`.
   - For each service, ensure the source branch is set to `railway-deployment`.
6. **Configure Environment Variables:** For each service, set the following environment variables. Note that Railway provides connection strings for databases; replace placeholders with Railway's provided variables (e.g., `${{MongoDB.MONGODB_URL}}` for MongoDB).

   #### API Gateway
   - `PORT=3000`
   - `NODE_ENV=production`
   - `JWT_SECRET=<your-jwt-secret>`
   - `FRONTEND_URL=<Railway Frontend Public URL with HTTPS>`
   - `AUTH_SERVICE_URL=<Railway Auth Service Private URL>`
   - `USER_SERVICE_URL=<Railway User Service Private URL>`
   - `CONTENT_SERVICE_URL=<Railway Content Service Private URL>`
   - `INTERACTION_SERVICE_URL=<Railway Interaction Service Private URL>`
   - `NOTIFICATION_SERVICE_URL=<Railway Notification Service Private URL>`
   - `PUBLIC_AUTH_SERVICE_URL=<Railway Auth Service Public URL>`
   - `PUBLIC_USER_SERVICE_URL=<Railway User Service Public URL>`
   - `PUBLIC_CONTENT_SERVICE_URL=<Railway Content Service Public URL>`
   - `PUBLIC_INTERACTION_SERVICE_URL=<Railway Interaction Service Public URL>`
   - `PUBLIC_NOTIFICATION_SERVICE_URL=<Railway Notification Service Public URL>`

   #### Auth Service
   - `PORT=4001`
   - `NODE_ENV=production`
   - `JWT_SECRET=<your-jwt-secret>`
   - `MONGO_URI=<Railway MongoDB Private URL>`
   - `RABBITMQ_URL=<Railway RabbitMQ Private URL>`
   - `BOOTSTRAP_ADMIN_EMAIL=admin@cinestream.com`
   - `BOOTSTRAP_ADMIN_PASSWORD=AdminPassword123!`

   #### Content Service
   - `PORT=4003`
   - `NODE_ENV=production`
   - `MONGO_URI=<Railway MongoDB Private URL>`
   - `REDIS_URL=<Railway Redis Private URL>`
   - `TMDB_API_KEY=<your-tmdb-api-key>`
   - `AUTH_SERVICE_URL=<Railway Auth Service Private URL>`
   - `JWT_SECRET=<your-jwt-secret>`

   #### Interaction Service
   - `MONGO_URI=<Railway MongoDB Private URL>`
   - `RABBITMQ_URL=<Railway RabbitMQ Private URL>`
   - `AUTH_SERVICE_URL=<Railway Auth Service Private URL>`
   - `PORT=4004`
   - `NODE_ENV=production`
   - `JWT_SECRET=<your-jwt-secret>`

   #### Notification Service
   - `PORT=4005`
   - `NODE_ENV=production`
   - `RABBITMQ_URL=<Railway RabbitMQ Private URL>`
   - `USER_SERVICE_URL=<Railway User Service Private URL>`
   - `AUTH_SERVICE_URL=<Railway Auth Service Private URL>`
   - `JWT_SECRET=<your-jwt-secret>`

   #### User Service
   - `PORT=4002`
   - `NODE_ENV=production`
   - `MONGO_URI=<Railway MongoDB Private URL>`
   - `RABBITMQ_URL=<Railway RabbitMQ Private URL>`
   - `AUTH_SERVICE_URL=<Railway Auth Service Private URL>`
   - `INTERACTION_SERVICE_URL=<Railway Interaction Service Private URL>`
   - `CONTENT_SERVICE_URL=<Railway Content Service Private URL>`
   - `JWT_SECRET=<your-jwt-secret>`

   #### Frontend
   - `PORT=8080`
   - `NEXT_PUBLIC_BACKEND_URL=<Railway API Gateway Public URL with HTTPS>`

7. **Deploy:** Railway will automatically build and deploy each service. Monitor the deployment logs for any issues.
8. **Access:** Once deployed, access the frontend via the Railway-provided URL for the frontend service.

Ensure all services are properly linked and that the `JWT_SECRET` is consistent across all services that require it.

**Demo:** A live demo is already hosted on Railway at [https://cine-stream.up.railway.app](https://cine-stream.up.railway.app).
