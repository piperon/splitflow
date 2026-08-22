#!/bin/bash

# ==============================================================================
# SplitFlow - Script auxiliar de envío de código hacia el NAS QNAP (10.54.1.2)
# Usuario SSH del NAS: pipe
# Ruta NAS: /share/Container/splitflow2/
# ==============================================================================

NAS_IP="10.54.1.2"
NAS_USER="pipe"
NAS_PATH="/share/Container/splitflow2/"

echo "📡 Transfiriendo código fuente a ${NAS_USER}@${NAS_IP}:${NAS_PATH}..."

rsync -avz --delete \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude 'dist' \
  --exclude 'data/*.db*' \
  ./ ${NAS_USER}@${NAS_IP}:${NAS_PATH}

echo "✅ Código sincronizado. Ejecutando despliegue con sudo docker compose en el NAS..."
ssh -t ${NAS_USER}@${NAS_IP} "cd ${NAS_PATH} && chmod +x deploy-nas.sh && ./deploy-nas.sh"
