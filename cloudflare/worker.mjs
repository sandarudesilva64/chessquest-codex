// Cloudflare entry point. Pages are served as static files; only /api/rooms reaches this code.
import { DurableObject } from "cloudflare:workers";
import { handleRoom } from "../server/rooms.mjs";

const day = 24 * 60 * 60 * 1000;

// One object holds every room. It handles storage calls one at a time, so two
// players can't overwrite each other. Plenty for friends; split per room if it gets busy.
export class Rooms extends DurableObject {
  seen = new Map();
  store() {
    const storage = this.ctx.storage;
    return {
      async getWithMetadata(key) {
        return await storage.get(key);
      },
      async setJSON(key, data, { onlyIfNew, onlyIfMatch } = {}) {
        const previous = await storage.get(key);
        if ((onlyIfNew && previous) || (onlyIfMatch && previous?.etag !== onlyIfMatch)) return { modified: false };
        await storage.put(key, { data, etag: crypto.randomUUID() });
        if (!(await storage.getAlarm())) await storage.setAlarm(Date.now() + day);
        return { modified: true };
      }
    };
  }
  async fetch(request) {
    return handleRoom(request, this.store(), Date.now(), this.seen);
  }
  // once a day, delete expired rooms so storage doesn't grow
  async alarm() {
    const rooms = await this.ctx.storage.list();
    const now = Date.now();
    for (const [id, lastSeen] of this.seen) {
      if (now - lastSeen >= day) this.seen.delete(id);
    }
    for (const [key, { data }] of rooms) {
      if (data.expires > now) continue;
      this.seen.delete(key + data.white);
      if (data.black) this.seen.delete(key + data.black);
      await this.ctx.storage.delete(key);
    }
    if (rooms.size) await this.ctx.storage.setAlarm(Date.now() + day);
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/rooms") return new Response("Not found", { status: 404 });
    try {
      return await env.ROOMS.get(env.ROOMS.idFromName("all")).fetch(request);
    } catch (error) {
      console.error("Online room request failed", error?.name);
      return Response.json({ error: "Online rooms are temporarily unavailable." }, { status: 503 });
    }
  }
};
