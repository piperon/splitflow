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

# Detectar IP del servidor o permitir anulación mediante variable NAS_IP
DETECTED_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "localhost")
NAS_IP="${NAS_IP:-$DETECTED_IP}"

echo -e "${CYAN}🚀 Iniciando despliegue automático de SplitFlow...${NC}\n"

# 1. Comprobar directorio de trabajo
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

echo -e "${YELLOW}📁 Directorio de despliegue:${NC} $APP_DIR"

# 2. Comando de Docker Compose
if command -v sudo &> /dev/null; then
    DOCKER_COMPOSE="sudo docker compose"
elif command -v docker &> /dev/null; then
    DOCKER_COMPOSE="docker compose"
else
    echo -e "${RED}❌ Error: Docker no está instalado en el sistema.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Comando configurado: ${DOCKER_COMPOSE}${NC}"

# 3. Crear directorio de datos persistente
echo -e "\n${YELLOW}💾 Preparando directorio de datos persistente en ./data...${NC}"
mkdir -p ./data
chmod 777 ./data

# 4. Crear archivo .env seguro si no existe (Generación de secreto cryptográfico aleatorio)
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚙️ Generando archivo .env con secreto seguro aleatorio...${NC}"
    
    # Generación de secreto aleatorio seguro
    if command -v openssl &> /dev/null; then
        RANDOM_JWT_SECRET=$(openssl rand -hex 32)
    else
        RANDOM_JWT_SECRET=$(head /dev/urandom | tr -dc A-Za-z0-9 | head -c 32)
    fi

    cat <<EOF > .env
PORT=3002
NODE_ENV=production
JWT_SECRET=${RANDOM_JWT_SECRET}
DB_PATH=/app/data/splitflow.db
EOF
    echo -e "${GREEN}✓ Archivo .env configurado con JWT_SECRET seguro aleatorio.${NC}"
fi

# 5. Detener contenedores previos si existen
echo -e "\n${YELLOW}🛑 Deteniendo instancias anteriores de SplitFlow...${NC}"
$DOCKER_COMPOSE down --remove-orphans || true

# 6. Construir e iniciar el contenedor (sudo docker compose up -d --build)
echo -e "\n${YELLOW}🔨 Reconstruyendo e iniciando contenedores (${DOCKER_COMPOSE} up -d --build)...${NC}"
$DOCKER_COMPOSE up -d --build

# 7. Verificar el estado del servicio y el Healthcheck
echo -e "\n${YELLOW}⏳ Esperando que el servicio responda en el puerto 3002...${NC}"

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
    echo -e "${GREEN}  🎉 ¡SPLITFLOW SE DESPLEGÓ CON ÉXITO!${NC}"
    echo -e "${GREEN}========================================================================${NC}"
    echo -e "${CYAN}🌐 Acceso Servidor:${NC}     http://${NAS_IP}:3002"
    echo -e "${CYAN}🌐 Acceso Local Host:${NC}   http://localhost:3002"
    echo -e "${CYAN}📡 Healthcheck:${NC}         http://localhost:3002/api/health"
    echo -e "\n${YELLOW}🔑 Credenciales Iniciales (Seed Mandatory):${NC}"
    echo -e "   • Usuario:    ${GREEN}pipe${NC}"
    echo -e "   • Contraseña: ${GREEN}12345${NC}"
    echo -e "\n${YELLOW}📋 Comandos de Gestión:${NC}"
    echo -e "   • Reconstruir / Iniciar:     ${CYAN}${DOCKER_COMPOSE} up -d --build${NC}"
    echo -e "   • Ver logs en tiempo real:   ${CYAN}${DOCKER_COMPOSE} logs -f${NC}"
    echo -e "   • Detener aplicación:        ${CYAN}${DOCKER_COMPOSE} down${NC}"
    echo -e "${GREEN}========================================================================${NC}\n"
else
    echo -e "\n${RED}⚠️ Advertencia: El servicio no respondió a tiempo en http://localhost:3002/api/health.${NC}"
    echo -e "Revisa los logs ejecutando: ${CYAN}${DOCKER_COMPOSE} logs${NC}"
    exit 1
fi
