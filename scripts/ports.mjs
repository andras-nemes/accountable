// Finds a free TCP port on 127.0.0.1, starting from a preferred one.
import net from 'node:net'

export function isFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => server.close(() => resolve(true)))
    server.listen(port, '127.0.0.1')
  })
}

export async function freePort(preferred, avoid = []) {
  for (let port = preferred; port < preferred + 200; port++) {
    if (avoid.includes(port)) continue
    if (await isFree(port)) return port
  }
  throw new Error(`No free port found near ${preferred}`)
}
