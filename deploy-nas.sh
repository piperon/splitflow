#!/bin/bash

# ==============================================================================
# SplitFlow - Script de Despliegue Automático para QNAP NAS / Container Station
# ==============================================================================

set -e

GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

export PATH="/usr/local/container-station/docker/bin:/share/CACHEDEV1_DATA/.qpkg/container-station/bin:/share/CACHEDEV2_DATA/.qpkg/container-station/bin:/usr/local/bin:/usr/bin:/bin:$PATH"

DETECTED_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "10.54.1.2")
NAS_IP="${NAS_IP:-$DETECTED_IP}"

echo -e "${CYAN}🚀 Iniciando despliegue de SplitFlow en QNAP NAS (${NAS_IP})...${NC}\n"

# 1. Comprobar directorio de trabajo
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

echo -e "${YELLOW}📁 Directorio de despliegue:${NC} $APP_DIR"

# 2. Localizar la ruta absoluta del ejecutable de Docker Compose en QNAP
COMPOSE_BIN=""

if [ -f /usr/local/container-station/docker/bin/docker-compose ]; then
    COMPOSE_BIN="/usr/local/container-station/docker/bin/docker-compose"
elif [ -f /share/CACHEDEV1_DATA/.qpkg/container-station/bin/docker-compose ]; then
    COMPOSE_BIN="/share/CACHEDEV1_DATA/.qpkg/container-station/bin/docker-compose"
elif [ -f /share/CACHEDEV2_DATA/.qpkg/container-station/bin/docker-compose ]; then
    COMPOSE_BIN="/share/CACHEDEV2_DATA/.qpkg/container-station/bin/docker-compose"
elif command -v docker-compose &> /dev/null; then
    COMPOSE_BIN=$(command -v docker-compose)
elif [ -f /usr/local/container-station/docker/bin/docker ]; then
    COMPOSE_BIN="/usr/local/container-station/docker/bin/docker compose"
elif [ -f /share/CACHEDEV1_DATA/.qpkg/container-station/bin/docker ]; then
    COMPOSE_BIN="/share/CACHEDEV1_DATA/.qpkg/container-station/bin/docker compose"
else
    COMPOSE_BIN="docker-compose"
fi

# Determinar si requiere sudo con la ruta absoluta
if command -v sudo &> /dev/null; then
    DOCKER_COMPOSE="sudo $COMPOSE_BIN"
else
    DOCKER_COMPOSE="$COMPOSE_BIN"
fi

echo -e "${GREEN}✓ Comando Docker Compose detectado: ${DOCKER_COMPOSE}${NC}"

# 3. Crear directorio de datos persistente
echo -e "\n${YELLOW}💾 Preparando directorio de datos persistente en ./data...${NC}"
mkdir -p ./data
chmod 777 ./data

# 4. Crear archivo .env si no existe
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚙️ Generando archivo .env con secreto seguro...${NC}"
    
    if command -v openssl &> /dev/null; then
        RANDOM_JWT_SECRET=$(openssl rand -hex 32)
    else
        RANDOM_JWT_SECRET="splitflow_secret_$(date +%s)_x982"
    fi

    cat <<EOF > .env
PORT=3002
NODE_ENV=production
JWT_SECRET=${RANDOM_JWT_SECRET}
DB_PATH=/app/data/splitflow.db
EOF
    echo -e "${GREEN}✓ Archivo .env configurado en puerto 3002.${NC}"
fi

# 5. Detener contenedores previos
echo -e "\n${YELLOW}🛑 Deteniendo instancias anteriores de SplitFlow...${NC}"
$DOCKER_COMPOSE down --remove-orphans || true

# 6. Construir e iniciar contenedores
echo -e "\n${YELLOW}🔨 Reconstruyendo e iniciando contenedores (${DOCKER_COMPOSE} up -d --build)...${NC}"
$DOCKER_COMPOSE up -d --build

# 7. Healthcheck
echo -e "\n${YELLOW}⏳ Esperando que el servicio responda en http://localhost:3002/api/health...${NC}"

MAX_RETRIES=30
RETRY=0
HEALTHY=false

while [ $RETRY -lt $MAX_RETRIES ]; do
    HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3002/api/health || true)
    if [ "$HTTP_CODE" = "200" ]; then
        HEALTHY=true
        break
    fi
    sleep 1
    RETRY=$((RETRY + 1))
    echo -n "."
done
echo ""

if [ "$HEALTHY" = true ]; then
    echo -e "\n${GREEN}========================================================================${NC}"
    echo -e "${GREEN}  🎉 ¡SPLITFLOW SE DESPLEGÓ CON ÉXITO EN EL NAS QNAP!${NC}"
    echo -e "${GREEN}========================================================================${NC}"
    echo -e "${CYAN}🌐 Acceso Directo NAS:${NC}   http://${NAS_IP}:3002"
    echo -e "${CYAN}🌐 Acceso Local Host:${NC}   http://localhost:3002"
    echo -e "${CYAN}📡 Healthcheck:${NC}         http://${NAS_IP}:3002/api/health"
    echo -e "\n${YELLOW}🔑 Credenciales de Administrador:${NC}"
    echo -e "   • Usuario:    ${GREEN}pipe${NC}"
    echo -e "   • Contraseña: ${GREEN}12345${NC}"
    echo -e "\n${YELLOW}📋 Comandos de Gestión:${NC}"
    echo -e "   • Ver logs en tiempo real:   ${CYAN}cd $APP_DIR && $DOCKER_COMPOSE logs -f${NC}"
    echo -e "   • Detener servicio:          ${CYAN}cd $APP_DIR && $DOCKER_COMPOSE down${NC}"
    echo -e "${GREEN}========================================================================${NC}\n"
else
    echo -e "\n${RED}⚠️ Advertencia: El servidor no respondió a tiempo en http://localhost:3002/api/health.${NC}"
    echo -e "Revisa los logs ejecutando: ${CYAN}$DOCKER_COMPOSE logs${NC}"
    exit 1
fi
