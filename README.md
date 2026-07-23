# Bitunix Journal

Trading journal personal + seguimiento de comisiones de partner de Bitunix. 100% local: tus claves API y todos los datos viven solo en tu ordenador (`data/journal.db`).

## Arrancar

```bash
npm run dev        # desarrollo → http://localhost:3400
npm run lan        # producción accesible desde el móvil/iPad → http://192.168.1.13:3400
```

(`npm run lan` compila y arranca; usa la IP local de tu Mac, que puedes comprobar con `ipconfig getifaddr en0`.)

## Primer uso

1. En Bitunix: perfil → **API Management** → crea una API key **solo lectura** (la lista de IPs puede quedar vacía).
2. Abre la app → **Ajustes** → pega API Key y Secret → Guardar.
3. Pulsa **Sincronizar** en el Dashboard. Se descargan:
   - Equity de futuros y balances spot (snapshot diario → curva de evolución de la cuenta).
   - Abonos de comisiones de referidos (`REFERRAL_COMMISSION` / `REFERRAL_CASHBACK`, hasta 365 días atrás la primera vez).
   - Historial de posiciones cerradas de futuros (PnL, fees, funding, leverage).

Sincroniza una vez al día (o cuando quieras): cada sync guarda el snapshot del día y añade solo lo nuevo.

## Desplegar en la nube (Vercel + Turso)

Para acceder desde cualquier sitio con el Mac apagado:

1. Crea un repo privado `bitunix-journal` en GitHub y haz push (o pídeselo a Claude).
2. Crea una base gratuita en [Turso](https://turso.tech) (login con GitHub) y copia la URL (`libsql://...`) y el token.
3. En [Vercel](https://vercel.com): Add New → Project → importa el repo. En **Environment Variables** añade:
   - `APP_PASSWORD` — contraseña de acceso (larga y aleatoria: `openssl rand -base64 24`)
   - `CRON_SECRET` — otra cadena aleatoria (autoriza la sincronización diaria automática de las 08:05)
   - `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` — los de Turso
4. Deploy. Entra en la URL, pon la contraseña, pega tus claves API en Ajustes y sincroniza.
5. En el iPhone: Safari → tu URL → Añadir a pantalla de inicio.

La contraseña protege toda la app; las sesiones caducan a los 30 días y hay bloqueo progresivo anti fuerza bruta. Cambiar `SESSION_EPOCH` (opcional) cierra todas las sesiones abiertas.

## Usarlo desde iPhone / iPad (modo local)

1. Con `npm run lan` corriendo en el Mac, abre **Safari** en el móvil (misma WiFi) → `http://192.168.1.13:3400`.
2. Botón compartir → **Añadir a pantalla de inicio**. Se instala como app privada a pantalla completa, con su icono.
3. Para acceder fuera de casa: instala [Tailscale](https://tailscale.com) (gratis) en el Mac y en el iPhone con la misma cuenta, y usa la IP de Tailscale del Mac en lugar de la local. Nada queda expuesto a internet.

> El Mac tiene que estar encendido con el servidor corriendo para que el móvil pueda ver la app.

## Estructura

- `lib/bitunix.ts` — cliente de la API firmada de Bitunix (doble SHA-256).
- `lib/sync.ts` — lógica de sincronización (snapshot, comisiones, trades).
- `lib/db.ts` / `lib/queries.ts` — SQLite local (better-sqlite3) y consultas.
- `app/` — Dashboard, Comisiones, Trades (journal con notas), Ajustes.
