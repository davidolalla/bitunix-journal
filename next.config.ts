import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Permite que dispositivos de la red local (p. ej. el iPhone) carguen los
  // recursos del servidor de desarrollo sin que Next los bloquee por CORS.
  allowedDevOrigins: ["192.168.1.13", "localhost"],
};

export default nextConfig;
