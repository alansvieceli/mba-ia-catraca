FROM node:24.22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
# --chown: o usuário node lê os arquivos mesmo que o clone tenha sido feito com umask restritivo
COPY --chown=node:node . .
USER node
CMD ["node", "src/server.js"]
