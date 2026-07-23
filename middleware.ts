import { NextRequest, NextResponse } from "next/server";

// App local expuesta como mucho en LAN/Tailscale. Este middleware corta:
// - DNS rebinding: solo se aceptan peticiones cuyo Host sea localhost,
//   una IP privada o un dominio de Tailscale.
// - CSRF desde webs de internet: en peticiones que mutan estado, el Origin
//   (si el navegador lo envía) debe coincidir con el Host.

const PRIVATE_HOST =
  /^(localhost|127\.0\.0\.1|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|100\.\d+\.\d+\.\d+|[\w-]+\.local|[\w-]+\.[\w-]+\.ts\.net)$/i;

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").replace(/:\d+$/, "");
  if (!PRIVATE_HOST.test(host)) {
    return new NextResponse("Host no permitido", { status: 403 });
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.headers.get("origin");
    if (origin) {
      let originHost = "";
      try {
        originHost = new URL(origin).hostname;
      } catch {
        /* Origin ilegible → se rechaza abajo */
      }
      if (originHost !== host) {
        return new NextResponse("Origen no permitido", { status: 403 });
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
