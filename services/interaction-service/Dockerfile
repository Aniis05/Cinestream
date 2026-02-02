FROM node:18-alpine

WORKDIR /app

COPY services/interaction-service/package*.json ./
RUN npm install
COPY services/interaction-service/ ./
COPY shared/ ../shared/
EXPOSE 4004
CMD ["npm", "start"]
