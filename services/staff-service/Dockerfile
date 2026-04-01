FROM node:20-alpine

WORKDIR /app

COPY services/staff-service/package*.json ./
RUN npm install --only=production

COPY ../docs /docs
COPY services/staff-service/src ./src

EXPOSE 5003
EXPOSE 50003

CMD ["node", "src/index.js"]
