import { io } from 'socket.io-client';

export const SERVER_URL = import.meta.env.VITE_SERVER_URL || '';
export const SOCKET_TIMEOUT_MS = 5000;

export const socket = io(SERVER_URL || undefined);

export function emitWithTimeout(event, payload, onResult) {
    const callback = (err, response) => {
        if (err) {
            onResult({ ok: false, timedOut: true, error: err, response: null });
        } else if (!response || response.status !== 'success') {
            onResult({ ok: false, timedOut: false, error: null, response });
        } else {
            onResult({ ok: true, timedOut: false, error: null, response });
        }
    };

    if (payload === undefined) {
        socket.timeout(SOCKET_TIMEOUT_MS).emit(event, callback);
    } else {
        socket.timeout(SOCKET_TIMEOUT_MS).emit(event, payload, callback);
    }
}
