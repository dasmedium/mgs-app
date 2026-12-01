FROM node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a

WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/gymnastics/package.json packages/gymnastics/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY apps/api/package.json apps/api/package.json
RUN npm ci

COPY packages ./packages
COPY apps/api ./apps/api

ENV NODE_ENV=production
CMD ["npm", "run", "start", "--workspace", "@mgs/api"]
