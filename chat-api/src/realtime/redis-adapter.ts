import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import type { Server } from 'socket.io';

/**
 * Lets several copies of the API share live sockets. An emit to a room on one
 * copy is passed through Redis to the sockets connected to the other copies,
 * and fetchSockets and disconnectSockets also reach every copy.
 * Returns a function that closes the two Redis connections after their last
 * commands have finished.
 */
export function attachRedisAdapter(server: Server, url: string): () => Promise<void> {
  const pub = new Redis(url, { maxRetriesPerRequest: null });
  const sub = pub.duplicate();
  // Without a listener an error event would crash the process.
  pub.on('error', () => undefined);
  sub.on('error', () => undefined);
  server.adapter(createAdapter(pub, sub));
  return async () => {
    await Promise.allSettled([pub.quit(), sub.quit()]);
  };
}
