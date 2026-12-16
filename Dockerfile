# 1. Node.js base image
FROM node:22

# 2. Container ke andar working directory
WORKDIR /app

# 3. Package files copy karo
COPY package*.json ./

# 4. Dependencies install karo
RUN npm ci

# 5. Project files copy karo
COPY . .

# 6. Application port
EXPOSE 3000

# 7. Server start karo
CMD ["npm", "start"]