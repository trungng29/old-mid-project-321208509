FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --only=production

COPY . .

EXPOSE 5002
EXPOSE 50002

CMD ["node", "src/index.js"]
