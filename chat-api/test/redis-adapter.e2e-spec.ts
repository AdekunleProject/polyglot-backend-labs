/**
 * Two Socket.IO servers stand in for two API pods. Skipped unless REDIS_TEST_URL is set:
 *   docker run -d --name it-redis -p 6380:6379 redis:7-alpine
 *   REDIS_TEST_URL=redis://localhost:6380 pnpm test:e2e
 */
import { createServer, Server as HttpServer } from 'http';
import type { AddressInfo } from 'net';
import { Server } from 'socket.io';
import { io as connect, Socket as ClientSocket } from 'socket.io-client';
import { attachRedisAdapter } from '../src/realtime/redis-adapter';

const url = process.env.REDIS_TEST_URL;
const suite = url ? describe : describe.skip;

interface Pod {
  http: HttpServer;
  io: Server;
  close: () => Promise<void>;
  port: number;
}

async function startPod(room: string): Promise<Pod> {
  const http = createServer();
  const io = new Server(http);
  const close = attachRedisAdapter(io, url as string);
  io.on('connection', (socket) => {
    void socket.join(room);
  });
  await new Promise<void>((resolve) => http.listen(0, resolve));
  return { http, io, close, port: (http.address() as AddressInfo).port };
}

suite('Socket.IO Redis adapter across two pods', () => {
  const room = `user:${Date.now()}`;
  let podA: Pod;
  let podB: Pod;
  let client: ClientSocket;

  beforeAll(async () => {
    podA = await startPod(room);
    podB = await startPod(room);
    client = connect(`http://localhost:${podB.port}`, { transports: ['websocket'] });
    await new Promise<void>((resolve) => client.on('connect', () => resolve()));
    // Let the server finish joining the room before the first emit.
    await new Promise((resolve) => setTimeout(resolve, 200));
  });

  afterAll(async () => {
    client.close();
    for (const pod of [podA, podB]) {
      await pod.io.close();
      await pod.close();
    }
  });

  it('delivers an emit from pod A to a socket connected to pod B', async () => {
    const received = new Promise<string>((resolve) => client.once('hello', resolve));
    podA.io.to(room).emit('hello', 'from-pod-a');
    await expect(received).resolves.toBe('from-pod-a');
  });

  it('sees a socket on another pod when asking who is online', async () => {
    const sockets = await podA.io.in(room).fetchSockets();
    expect(sockets).toHaveLength(1);
  });

  it('disconnects a socket on another pod', async () => {
    const closed = new Promise<string>((resolve) => client.once('disconnect', resolve));
    podA.io.in(room).disconnectSockets(true);
    await expect(closed).resolves.toBe('io server disconnect');
  });
});
