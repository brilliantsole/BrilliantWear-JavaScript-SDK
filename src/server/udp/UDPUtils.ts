// (UDP's frames are the transport frame's: see TransportUtils)

/** how long the server keeps a client it hasn't heard from (clients ping every second or so) */
export const removeUDPClientTimeout = 4_000;
