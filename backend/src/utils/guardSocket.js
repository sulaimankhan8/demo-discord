const noop = () => {};

/**
 * Makes every event reach its handler as (object, function), whatever the client sent. Without
 * this, one badly formed message, such as a null payload, throws in a handler and stops the
 * whole server.
 */
export function guardSocket(socket) {
  socket.use((packet, next) => {
    const [event, payload] = packet;
    const last = packet.at(-1);
    const isObject = payload !== null && typeof payload === "object" && !Array.isArray(payload);
    packet.splice(0, packet.length, event, isObject ? payload : {}, typeof last === "function" ? last : noop);
    next();
  });
}
