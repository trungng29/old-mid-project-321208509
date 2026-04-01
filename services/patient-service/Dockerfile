FROM node:20-alpine

WORKDIR /app

COPY services/patient-service/package*.json ./
RUN npm install --only=production

COPY ../docs /docs
COPY services/patient-service/src ./src

EXPOSE 5002
EXPOSE 50002

CMD ["node", "src/index.js"]
