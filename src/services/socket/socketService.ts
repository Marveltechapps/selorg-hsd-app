import {io, type Socket} from 'socket.io-client';
import {config} from '../../config/config';

/**
 * Socket.IO client for HHD order pool events.
 * Backend path: `/hhd-socket.io` (see selorg-service realtime gateway).
 */
type Listener = (payload: unknown) => void;

class SocketService {
  private listeners = new Map<string, Set<Listener>>();
  private connected = false;
  private socket: Socket | null = null;
  private token: string | null = null;

  connect(token: string): void {
    this.token = token;
    if (config.USE_MOCK) {
      this.connected = true;
      return;
    }
    if (this.socket?.connected) {
      return;
    }
    this.disconnectSocketOnly();

    this.socket = io(config.WS_URL, {
      path: config.WS_PATH,
      transports: ['websocket', 'polling'],
      auth: {token},
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1500,
      reconnectionAttempts: Infinity,
    });

    this.socket.on('connect', () => {
      this.connected = true;
    });
    this.socket.on('disconnect', () => {
      this.connected = false;
    });
    this.socket.on('connect_error', () => {
      this.connected = false;
    });

    // Fan server events into local listeners (including aliases).
    const fan = (event: string) => (payload: unknown) => {
      this.listeners.get(event)?.forEach(cb => cb(payload));
    };
    [
      'order:available',
      'assignorder:assigned',
      'order.created',
      'order.confirmed',
      'order.cancelled',
      'realtime:ready',
    ].forEach(event => {
      this.socket?.on(event, fan(event));
    });
  }

  private disconnectSocketOnly(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.connected = false;
  }

  disconnect(): void {
    this.disconnectSocketOnly();
    this.listeners.clear();
    this.token = null;
  }

  isConnected(): boolean {
    return this.connected;
  }

  on(event: string, cb: Listener): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(cb);
    // Late bind if socket already up
    if (this.socket && this.token) {
      this.socket.on(event, cb as (payload: unknown) => void);
    }
    return () => this.listeners.get(event)?.delete(cb);
  }

  /** test / simulator hook to fan an event out to listeners */
  emitLocal(event: string, payload: unknown): void {
    this.listeners.get(event)?.forEach(cb => cb(payload));
  }
}

export const socketService = new SocketService();
