import {config} from '../../config/config';

/**
 * Socket.IO interface. The prototype has no realtime layer; the HHD backend
 * exposes `/hhd-socket.io` with events like `assignorder:assigned`.
 * This is a no-op implementation by default — swap in `socket.io-client`
 * here and the rest of the app is unaffected.
 */
type Listener = (payload: unknown) => void;

class SocketService {
  private listeners = new Map<string, Set<Listener>>();
  private connected = false;

  connect(_token: string): void {
    if (config.USE_MOCK) {
      this.connected = true;
      return;
    }
    // real: this.io = io(config.WS_URL, { path: config.WS_PATH, auth: { token } });
    this.connected = true;
  }

  disconnect(): void {
    this.connected = false;
    this.listeners.clear();
  }

  isConnected(): boolean {
    return this.connected;
  }

  on(event: string, cb: Listener): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(cb);
    return () => this.listeners.get(event)?.delete(cb);
  }

  /** test / simulator hook to fan an event out to listeners */
  emitLocal(event: string, payload: unknown): void {
    this.listeners.get(event)?.forEach(cb => cb(payload));
  }
}

export const socketService = new SocketService();
