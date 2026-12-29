import { WebSocketTransport } from '@colyseus/ws-transport';
import { defineRoom, defineServer } from '@colyseus/core';
import express from 'express';
import { ROOM } from '../src/net/lobby';
import { BattleRoom } from './battleRoom';

/** Nothing a page sends is larger than this. Bytes. */
const LARGEST = 4096;

/** The game server. It also hands out the page itself, when `site` is where that was built. */
export async function start(port: number, hostname?: string, site?: string) {
  const server = defineServer({
    greet: false,
    transport: new WebSocketTransport({ maxPayload: LARGEST }),
    rooms: { [ROOM]: defineRoom(BattleRoom).filterBy(['arena']) }, // who just wants to play meets those in the same arena
    express: (app) => {
      if (site) app.use(express.static(site));
    },
  });
  await server.listen(port, hostname);
  return server;
}
