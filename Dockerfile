FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src/server src/server
COPY src/shared src/shared
COPY --from=build /app/dist dist
# The volume mounted here takes over this folder's owner.
RUN mkdir data && chown node:node data
USER node
EXPOSE 3000
CMD ["node", "src/server/index.ts"]
