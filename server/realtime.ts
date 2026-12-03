import type { Response } from 'express';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { connectionConfig, query } from './db.js';

/**
 * Live updates via Server-Sent Events.
 * Every change is pushed to browsers connected to this server instance, and also
 * published through PostgreSQL NOTIFY so that other instances (if you ever scale
 * to more than one replica on Railway) forward it to their browsers too.
 */

const CHANNEL = 'tracker_changes';
const instanceId = randomUUID();
const clients = new Set<Response>();
let listener: pg.Client | null = null;

export interface ChangeEvent {
  resource: string;
  action: string;
  id?: number | null;
  origin?: string | null; // browser tab that made the change
}

function send(evt: ChangeEvent) {
  const payload = `event: change\ndata: ${JSON.stringify(evt)}\n\n`;
  for (const res of clients) res.write(payload);
}

export async function publish(evt: ChangeEvent) {
  send(evt);
  try {
    await query('SELECT pg_notify($1, $2)', [CHANNEL, JSON.stringify({ ...evt, instance: instanceId })]);
  } catch (err) {
    console.warn('[realtime] notify failed', (err as Error).message);
  }
}

export function addClient(res: Response) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`retry: 3000\n`);
  res.write(`event: hello\ndata: ${JSON.stringify({ clients: clients.size + 1 })}\n\n`);
  clients.add(res);
  res.on('close', () => clients.delete(res));
}

export function clientCount() {
  return clients.size;
}

// Heartbeat keeps proxies from closing idle connections
setInterval(() => {
  for (const res of clients) res.write(`: ping ${Date.now()}\n\n`);
}, 25_000).unref();

export async function startListener() {
  try {
    listener = new pg.Client(connectionConfig());
    listener.on('error', (err) => {
      console.warn('[realtime] listener error, reconnecting in 5s', err.message);
      listener = null;
      setTimeout(startListener, 5000);
    });
    await listener.connect();
    await listener.query(`LISTEN ${CHANNEL}`);
    listener.on('notification', (msg) => {
      if (!msg.payload) return;
      try {
        const evt = JSON.parse(msg.payload);
        if (evt.instance === instanceId) return; // already sent locally
        delete evt.instance;
        send(evt);
      } catch {
        /* ignore malformed */
      }
    });
  } catch (err) {
    console.warn('[realtime] could not start listener, retrying in 5s', (err as Error).message);
    listener = null;
    setTimeout(startListener, 5000);
  }
}
