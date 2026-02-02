FROM node:18-alpine

WORKDIR /app

COPY services/content-service/package*.json ./
RUN npm install
COPY services/content-service/ ./
COPY shared/ ../shared/
EXPOSE 4003
CMD ["npm", "start"]
