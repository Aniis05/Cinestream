FROM node:18-alpine

WORKDIR /app

COPY services/user-service/package*.json ./
RUN npm install
COPY services/user-service/ ./
COPY shared/ ../shared/
EXPOSE 4002
CMD ["npm", "start"]
