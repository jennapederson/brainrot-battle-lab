import type {NextConfig} from 'next'
import {networkInterfaces} from 'node:os'

// Phones on the LAN open card pages at http://<laptop LAN IP>:3000, so allow
// this machine's own IPv4 addresses as dev origins. Nothing is hardcoded.
const lanAddresses = Object.values(networkInterfaces())
  .flat()
  .flatMap((net) => (net && net.family === 'IPv4' && !net.internal ? [net.address] : []))

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: lanAddresses,
}

export default nextConfig
