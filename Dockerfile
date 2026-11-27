FROM node:22-bookworm-slim AS frontend
WORKDIR /src
COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend
WORKDIR /src
COPY backend/Cantina.Api.csproj ./
RUN dotnet restore Cantina.Api.csproj
COPY backend/ ./
RUN dotnet publish Cantina.Api.csproj -c Release -o /publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=backend /publish ./
COPY --from=frontend /src/dist ./wwwroot
RUN mkdir -p /app/keys && chown app:app /app/keys && chmod 700 /app/keys
USER app
EXPOSE 8080
ENV ASPNETCORE_HTTP_PORTS=8080
ENTRYPOINT ["dotnet", "Cantina.Api.dll"]
