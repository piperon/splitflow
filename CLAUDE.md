# CLAUDE.md - Contexto y Guía de Auditoría de SplitFlow

Este documento contiene la documentación arquitectónica, técnica, operativa y de dominio de **SplitFlow** para permitir auditorías de código, mantenimiento y desarrollo eficiente con Claude Code.

---

## 📌 1. Visión General del Proyecto

**SplitFlow** es una aplicación web progresiva (PWA) y colaborativa para la **gestión, división y simplificación de gastos compartidos** en viajes, eventos y grupos de convivencia (estilo *Splitwise*).

### Objetivos Clave:
1. **Colaboración Multi-usuario:** Cada usuario inicia sesión en su propia cuenta y gestiona los eventos en los que participa o ha sido invitado.
2. **Control de Usuarios por Administración:** Los usuarios son creados previamente por el Administrador (`admin`), garantizando un entorno controlado.
3. **Flujo de Invitaciones y Aceptación:** Cuando un usuario es invitado a un evento, debe aceptar la invitación para acceder y participar en el balance.
4. **Optimización Financiera (MinFlow):** Algoritmo propio de flujo mínimo que reduce las transferencias cruzadas entre participantes al menor número posible de transacciones.
5. **Auditoría, Reportes y Exportación:** Generación de informes financieros detallados e imprimibles, y exportación completa a formato CSV (con UTF-8 BOM para compatibilidad con Excel).
6. **Despliegue en Servidor Local / NAS QNAP:** Empaquetado en contenedor Docker multi-arquitectura optimizado para QNAP Container Station y entornos Node.js.

---

## 🛠️ 2. Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, Canvas Image Compressor |
| **Backend** | Express 4/5, TypeScript, `tsx`, SQLite3 (WAL Mode) con `sqlite`, JWT, Cookie-Parser, BcryptJS |
| **Base de Datos** | SQLite3 (`splitflow.db`) persistida en `./data` o volumen Docker `/app/data` |
| **PWA / Móvil** | Service Worker (`sw.js`), Web App Manifest (`manifest.json`), Assets táctiles Apple Safari & Android |
| **Contenedores** | Dockerfile multi-stage (`node:22-alpine`), Docker Compose, scripts bash para QNAP NAS |

---

## 📂 3. Estructura del Código

```text
easyvaca/
├── CLAUDE.md                   # Este archivo de contexto y auditoría
├── package.json                # Dependencias, scripts y metadatos
├── tsconfig.json               # Configuración TypeScript
├── vite.config.ts              # Configuración Vite + React + Tailwind
├── tailwind.config.js          # Configuración de estilos Tailwind v4
├── Dockerfile                  # Imagen Docker de producción multi-etapa
├── docker-compose.yml          # Configuración de servicios Docker
├── deploy-nas.sh               # Script de compilación y despliegue a QNAP NAS
├── index.html                  # Plantilla HTML con metadatos PWA y favicons
├── data/                       # Directorio de persistencia de SQLite (ignorado en git)
│   └── splitflow.db
├── public/                     # Iconos PWA, favicons y manifest
│   ├── manifest.json
│   ├── sw.js
│   ├── icon.svg
│   └── icon-192.png / icon-512.png
└── src/
    ├── backend/                # API Express y Lógica de Negocio
    │   ├── server.ts           # Punto de entrada Express y healthcheck
    │   ├── config/
    │   │   └── env.ts          # Variables de entorno tipadas
    │   ├── db/
    │   │   └── connection.ts   # Conexión SQLite, esquemas, migraciones y seed inicial
    │   ├── middleware/
    │   │   └── auth.middleware.ts  # Autenticación JWT (cookie/bearer) y requireAdmin
    │   ├── routes/
    │   │   ├── auth.routes.ts      # Login, logout, /me, perfil, contraseña
    │   │   ├── admin.routes.ts     # Panel Admin: CRUD usuarios, eventos, gastos, estadísticas
    │   │   ├── user.routes.ts      # Directorio de usuarios para invitaciones (/api/users)
    │   │   ├── invitation.routes.ts# Bandeja de invitaciones (/api/invitations, accept, reject)
    │   │   ├── event.routes.ts     # CRUD eventos, invitaciones, miembros, reporte y CSV
    │   │   ├── expense.routes.ts   # CRUD gastos, divisiones (splits), adjuntos
    │   │   └── settlement.routes.ts# Pagos directos / reembolsos entre integrantes
    │   └── services/
    │       └── minflow.service.ts  # Algoritmo MinFlow de simplificación de deudas
    └── client/                 # Aplicación Frontend Single Page (SPA)
        ├── main.tsx            # Punto de entrada React
        ├── App.tsx             # Enrutador principal de vistas y guardas de autenticación
        ├── index.css           # Estilos globales y directivas Tailwind v4
        ├── context/
        │   ├── AuthContext.tsx # Estado global de autenticación y usuario
        │   └── ThemeContext.tsx# Modo Claro / Oscuro con persistencia en localStorage
        ├── pages/
        │   ├── Login.tsx       # Inicio de sesión
        │   ├── Dashboard.tsx   # Vista principal: balances globales, invitaciones y eventos
        │   ├── EventDetail.tsx # Detalle del evento (Gastos, Balances, MinFlow, Reporte, Logs)
        │   └── AdminPanel.tsx  # Panel de administración global (usuarios, métricas, auditoría)
        ├── components/
        │   ├── Navbar.tsx              # Barra de navegación superior con accesos y perfil
        │   ├── Modal.tsx               # Componente modal accesible y responsive
        │   ├── MemberBadge.tsx         # Avatar circular con iniciales y color distintivo
        │   ├── AddEventModal.tsx       # Creación de eventos con selector de usuarios registrados
        │   ├── AddExpenseModal.tsx     # Creación de gastos con 4 tipos de división y fotos
        │   ├── AddSettlementModal.tsx  # Registro de pago directo / liquidación
        │   ├── InviteMembersModal.tsx  # Invitación de usuarios del sistema a un evento
        │   ├── InvitationsBanner.tsx   # Notificación de invitaciones pendientes en Dashboard
        │   ├── EventReportModal.tsx    # Modal de informe consolidado e imprimible en PDF
        │   ├── ProfileModal.tsx        # Edición de nombre, avatar y cambio de contraseña
        │   └── PWAInstallPrompt.tsx    # Guía interactiva de instalación PWA (iOS/Android/Desktop)
        └── utils/
            ├── api.ts                  # Cliente fetch autenticado con manejo de errores
            ├── formatters.ts           # Formateadores de moneda (COP, USD, etc.) y fechas
            ├── imageCompressor.ts      # Compresión de imágenes en cliente (HTML5 Canvas)
            └── csvExporter.ts          # Descarga directa del archivo CSV formateado
```

---

## 🗄️ 4. Esquema de Base de Datos (SQLite)

### Tablas Principales:

1. **`users`**:
   - `id` (TEXT PK): Identificador único del usuario (ej. `usr_...`).
   - `username` (TEXT UNIQUE NOT NULL): Nombre de usuario (minúsculas).
   - `name` (TEXT NOT NULL): Nombre completo o visible.
   - `password_hash` (TEXT NOT NULL): Hash bcrypt con salt rounds 10.
   - `role` (TEXT NOT NULL DEFAULT 'user'): `'admin'` o `'user'`.
   - `avatar_color` (TEXT): Color hexadecimal para avatar.
   - `created_at` (DATETIME).

2. **`events`**:
   - `id` (TEXT PK): Identificador del evento (ej. `evt_...`).
   - `name` (TEXT NOT NULL): Título del viaje / evento.
   - `description` (TEXT): Descripción opcional.
   - `currency` (TEXT DEFAULT 'COP'): Moneda base (COP, USD, EUR, etc.).
   - `date` (TEXT NOT NULL): Fecha ISO (YYYY-MM-DD).
   - `image_url` (TEXT): Portada (Data URL base64 comprimido o URL externa).
   - `created_by` (TEXT FK -> users.id).
   - `created_at` (DATETIME).

3. **`event_members`**:
   - `id` (TEXT PK): Identificador de membresía (ej. `mem_...`).
   - `event_id` (TEXT FK -> events.id ON DELETE CASCADE).
   - `name` (TEXT NOT NULL): Nombre del participante.
   - `user_id` (TEXT FK -> users.id ON DELETE SET NULL): Cuenta vinculada del usuario.
   - `status` (TEXT NOT NULL DEFAULT 'accepted'): `'accepted'`, `'pending'`, `'rejected'`.
   - `invited_by` (TEXT FK -> users.id): Usuario que originó la invitación.
   - `avatar_color` (TEXT): Color distintivo.
   - `created_at` (DATETIME).

4. **`expenses`**:
   - `id` (TEXT PK): Identificador del gasto (ej. `exp_...`).
   - `event_id` (TEXT FK -> events.id ON DELETE CASCADE).
   - `title` (TEXT NOT NULL): Concepto del gasto.
   - `amount` (REAL NOT NULL): Monto total.
   - `currency` (TEXT NOT NULL): Moneda del gasto.
   - `category` (TEXT DEFAULT 'General'): Comida, Alojamiento, Transporte, etc.
   - `location_store` (TEXT): Nombre del establecimiento o comercio.
   - `attachment_url` (TEXT): Comprobante/recibo comprimido.
   - `date` (TEXT NOT NULL): Fecha del gasto.
   - `payer_id` (TEXT FK -> event_members.id ON DELETE CASCADE): Quién pagó la cuenta.
   - `split_type` (TEXT DEFAULT 'equal'): `'equal'`, `'percentage'`, `'shares'`, `'exact'`.
   - `created_by` (TEXT FK -> users.id): Usuario en sesión que registró el gasto.
   - `created_at` (DATETIME).

5. **`expense_splits`**:
   - `id` (TEXT PK).
   - `expense_id` (TEXT FK -> expenses.id ON DELETE CASCADE).
   - `member_id` (TEXT FK -> event_members.id ON DELETE CASCADE).
   - `amount` (REAL NOT NULL): Monto asignado al participante.
   - `percentage` (REAL): Porcentaje (si aplica).
   - `shares` (REAL): Número de partes (si aplica).

6. **`settlements`**:
   - `id` (TEXT PK): Identificador del pago.
   - `event_id` (TEXT FK -> events.id ON DELETE CASCADE).
   - `from_member_id` (TEXT FK -> event_members.id).
   - `to_member_id` (TEXT FK -> event_members.id).
   - `amount` (REAL NOT NULL): Monto transferido.
   - `currency` (TEXT NOT NULL).
   - `date` (TEXT NOT NULL).
   - `notes` (TEXT).
   - `created_by` (TEXT FK -> users.id).
   - `created_at` (DATETIME).

7. **`activity_logs`**:
   - `id` (TEXT PK).
   - `event_id` (TEXT FK -> events.id ON DELETE CASCADE).
   - `user_name` (TEXT NOT NULL).
   - `action` (TEXT NOT NULL).
   - `created_at` (DATETIME).

---

## 🧮 5. Algoritmo MinFlow de Minimización de Deudas

Ubicado en `src/backend/services/minflow.service.ts`:
1. **Cálculo de Balances Netos:**
   $$\text{NetBalance}_i = (\text{TotalPagado}_i + \text{LiquidacionesPagadas}_i) - (\text{TotalConsumido}_i + \text{LiquidacionesRecibidas}_i)$$
2. **Filtrado:** Solo participan los miembros con estado `accepted` (o `NULL`).
3. **Clasificación:** Se separan en dos listas: *Deudores* ($\text{NetBalance} < 0$) y *Acreedores* ($\text{NetBalance} > 0$), ordenados de mayor a menor monto.
4. **Emparejamiento Voraz (*Greedy Matching*):**
   - Transfiere $\min(|\text{Deuda}|, \text{Crédito})$ entre el mayor deudor y el mayor acreedor.
   - Reduce las variables y avanza el índice correspondiente hasta saldar todas las diferencias a $0.00$.

---

## 🔒 6. Seguridad y Reglas de Negocio

1. **Autenticación:**
   - Tokens JWT firmados con `JWT_SECRET`, enviados en Cookie HTTP-only (`token`) o cabecera `Authorization: Bearer <token>`.
   - Semilla inicial obligatoria en `connection.ts`: Usuario `pipe` con rol `admin`. Su contraseña se toma de `ADMIN_INITIAL_PASSWORD` o, si no se define, se genera aleatoria (se imprime una vez en el log) y se fuerza su cambio en el primer inicio de sesión (`must_change_password`).
   - `JWT_SECRET` es **obligatorio** en producción: el arranque aborta si falta, es inseguro o mide menos de 32 caracteres. En desarrollo se genera un secreto efímero.
   - CORS restringido por `ALLOWED_ORIGINS` (allowlist); en desarrollo se permite `localhost`. Cookie de sesión `httpOnly` + `sameSite: strict`. El token NO se almacena en `localStorage`.
   - Rate limiting: `POST /api/auth/login` limitado (anti fuerza bruta) y límite general en `/api`. Contraseña mínima de 8 caracteres.
   - Acceso a eventos centralizado en `middleware/eventAccess.middleware.ts` (`requireEventAccess` lectura, `requireEventEditor` escritura), aplicado también a `/report` y `/export/csv`.
2. **Permisos Colaborativos:**
   - Un usuario estándar solo puede ver eventos donde sea el creador o un miembro aceptado/invitado.
   - Solo los miembros con estado `accepted` pueden registrar gastos, divisiones y pagos.
   - Solo el creador del gasto, el organizador del evento o un administrador pueden eliminar un gasto o pago.
   - Un miembro no puede ser eliminado del evento si ya tiene gastos o pagos asociados en el historial.
3. **Manejo de Cargas Pesadas:**
   - Límites del body parser de Express aumentados a 50MB (`express.json({ limit: '50mb' })`).
   - Compresión previa en el navegador (`imageCompressor.ts`) para optimizar fotos de recibos y portadas antes de la transmisión.

---

## 🌐 7. Endpoints de la API

| Método | Endpoint | Descripción | Autenticación |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Iniciar sesión y emitir JWT | Pública |
| `POST` | `/api/auth/logout` | Cerrar sesión y limpiar cookies | Pública |
| `GET` | `/api/auth/me` | Obtener datos del usuario en sesión | `requireAuth` |
| `PUT` | `/api/auth/profile` | Actualizar nombre y color de avatar | `requireAuth` |
| `PUT` | `/api/auth/password` | Cambiar contraseña | `requireAuth` |
| `GET` | `/api/users` | Listar usuarios registrados para invitar | `requireAuth` |
| `GET` | `/api/invitations` | Consultar invitaciones pendientes del usuario | `requireAuth` |
| `POST` | `/api/invitations/:id/accept` | Aceptar invitación a un evento | `requireAuth` |
| `POST` | `/api/invitations/:id/reject` | Rechazar invitación a un evento | `requireAuth` |
| `GET` | `/api/events` | Listar eventos del usuario (y conteo de invitaciones) | `requireAuth` |
| `POST` | `/api/events` | Crear evento e invitar usuarios | `requireAuth` |
| `GET` | `/api/events/:id` | Detalle del evento, miembros, gastos, balances | `requireAuth` |
| `POST` | `/api/events/:id/invite` | Invitar más usuarios a un evento existente | `requireAuth` |
| `DELETE` | `/api/events/:id/members/:mId` | Remover participante o cancelar invitación | `requireAuth` |
| `GET` | `/api/events/:id/report` | Datos consolidados para reporte financiero | `requireAuth` |
| `GET` | `/api/events/:id/export/csv` | Descarga de archivo CSV con UTF-8 BOM | `requireAuth` |
| `DELETE` | `/api/events/:id` | Eliminar evento (Creador o Admin) | `requireAuth` |
| `POST` | `/api/events/:id/expenses` | Registrar nuevo gasto con división | `requireAuth` |
| `DELETE` | `/api/events/:id/expenses/:expId`| Eliminar gasto | `requireAuth` |
| `POST` | `/api/events/:id/settlements`| Registrar pago directo entre miembros | `requireAuth` |
| `DELETE` | `/api/events/:id/settlements/:sId`| Eliminar pago registrado | `requireAuth` |
| `GET` | `/api/admin/users` | Listar todos los usuarios del sistema | `requireAdmin` |
| `POST` | `/api/admin/users` | Crear nuevo usuario en el sistema | `requireAdmin` |
| `PUT` | `/api/admin/users/:id/reset-password` | Restablecer contraseña de usuario | `requireAdmin` |
| `DELETE` | `/api/admin/users/:id` | Eliminar usuario del sistema | `requireAdmin` |
| `GET` | `/api/admin/stats` | Métricas globales del sistema | `requireAdmin` |
| `GET` | `/api/health` | Healthcheck y estado de servicio | Pública |

---

## 💻 8. Comandos de Desarrollo y Verificación

```bash
# Instalar dependencias
npm install

# Iniciar backend y frontend en desarrollo concurrente
npm run dev

# Iniciar solo backend (con recarga en vivo)
npm run dev:backend

# Iniciar solo frontend (Vite dev server)
npm run dev:frontend

# Verificar tipado TypeScript (sin emitir archivos)
npx tsc --noEmit

# Compilar frontend para producción (genera dist/public/)
npm run build

# Iniciar servidor Express en producción
npm start

# Desplegar a NAS QNAP
npm run deploy:nas
```

---

## 📋 9. Lista de Verificación para Auditorías de Código

Al revisar o realizar cambios en el proyecto, validar:
- [ ] **Persistencia:** Las consultas SQL usan parámetros (`?`) para evitar inyección SQL.
- [ ] **Manejo de Balances:** Comprobar que solo los miembros con estado `accepted` se incluyan en los cálculos de `minflow.service.ts`.
- [ ] **Compatibilidad de CSV:** Verificar que el endpoint de exportación mantenga el carácter BOM `\uFEFF` y escape comillas dobles (`""`).
- [ ] **Móvil / Responsive:** Proteger contra desbordamiento horizontal (`overflow-x-hidden`) en vistas móviles y verificar soporte en modo oscuro con clases Tailwind.
- [ ] **Construcción:** Asegurarse de que `npx tsc --noEmit` y `npm run build` compilen sin errores tras cada modificación.
