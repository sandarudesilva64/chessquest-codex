// Online room rules. The host supplies the storage (see cloudflare/worker.mjs).
import { createHash, randomBytes } from "node:crypto";
import chess from "../js/vendor/chess.js";

const { Chess } = chess;
const controls = new Set(["0+0","180+2","300+0","600+0","900+10"]);
const lifetime = 24 * 60 * 60 * 1000;
const awayAfter = 12000; // each open game asks for news every few seconds
const result = (status, payload) => Response.json(payload, {
  status, headers: { "Cache-Control": "no-store" }
});
const fail = (status, error) => result(status, { error });

function position(room) {
  const game = new Chess();
  for (const move of room.moves) game.move(move);
  return game;
}
function newClock(control) {
  const [seconds, increment] = control.split("+").map(Number);
  return seconds ? { control, increment: increment * 1000, w: seconds * 1000, b: seconds * 1000, since: null } : null;
}
function state(code, room, side, now, game = position(room)) {
  const ending = room.ending || (game.in_checkmate()
    ? { type: "checkmate", winner: game.turn() === "w" ? "b" : "w" }
    : game.in_draw() ? { type: "draw", reason: game.in_stalemate() ? "stalemate" :
      game.insufficient_material() ? "insufficient material" :
      game.in_threefold_repetition() ? "threefold repetition" : "the 50-move rule" } : null);
  const turn = game.turn();
  let clock = null;
  if (room.clock) {
    const { w, b, since } = room.clock;
    const active = !ending && since !== null ? turn : null;
    clock = { w, b, active };
    if (active) clock[active] = Math.max(0, clock[active] - Math.max(0, now - since));
  }
  return { clock, code, side, ready: Boolean(room.black), revision: room.revision,
    moves: room.moves, turn, check: game.in_check(), ending, drawOffer: ending ? null : room.drawOffer ?? null, round: room.round || 1,
    rematch: room.rematch || [], drawDeclinedFor: ending ? null : room.drawDeclinedFor ?? null };
}

// seen = when each player last asked, kept in memory so polling writes nothing to storage
export async function handleRoom(request, store, now = Date.now(), seen = new Map()) {
  if (request.method !== "POST") return fail(405, "Use POST.");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return fail(415, "Expected JSON.");
  const text = await request.text();
  if (text.length > 1024) return fail(413, "Request too large.");
  let input;
  try { input = JSON.parse(text); } catch { return fail(400, "Invalid request."); }
  if (!input || typeof input.token !== "string" || !/^[a-f0-9]{32}$/.test(input.token))
    return fail(400, "Invalid player session.");
  const token = createHash("sha256").update(input.token).digest("hex");
  const { action, code } = input;
  if (action === "create") {
    const control = input.control ?? "0+0";
    if (!controls.has(control)) return fail(400, "Choose a supported time control.");
    const newCode = randomBytes(6).toString("hex");
    const room = { clock: newClock(control), white: token, black: null, moves: [], revision: 0, expires: now + lifetime };
    const saved = await store.setJSON(newCode, room, { onlyIfNew: true });
    return saved.modified ? result(201, state(newCode, room, "w", now)) : fail(409, "Try creating the room again.");
  }
  if (typeof code !== "string" || !/^[a-f0-9]{12}$/.test(code))
    return fail(400, "Enter a 12-character room code.");
  const entry = await store.getWithMetadata(code, { type: "json", consistency: "strong" });
  const room = entry?.data;
  if (!room || room.expires <= now) return fail(404, "Room not found or expired.");
  const side = token === room.white ? "w" : token === room.black ? "b" : null;
  async function save(updated, player) {
    // A concurrent chat write changes the storage tag but not the chess revision.
    let latest = entry, saved;
    for (let attempt = 0; attempt < 3; attempt++) {
      saved = await store.setJSON(code, {
        ...updated, chat: latest.data.chat || [], revision: room.revision + 1, expires: now + lifetime
      }, { onlyIfMatch: latest.etag });
      if (saved.modified) break;
      latest = await store.getWithMetadata(code, { type: "json", consistency: "strong" });
      if (latest?.data.revision !== room.revision) break;
    }
    if (!saved.modified) return fail(409, "The room changed. Try again.");
    return result(200, state(code, { ...updated, revision: room.revision + 1 }, player, now));
  }
  if (action === "join") {
    if (side) return result(200, state(code, room, side, now));
    if (room.black) return fail(409, "This room already has two players.");
    return save({ ...room, black: token }, "b");
  }
  if (!side) return fail(403, "Join this room before playing.");
  seen.set(code + token, now);
  const opponent = side === "w" ? room.black : room.white;
  // after a server restart nothing is remembered, so start timing from now
  if (opponent && !seen.has(code + opponent)) seen.set(code + opponent, now);
  const opponentAway = Boolean(opponent) && now - seen.get(code + opponent) > awayAfter;
  // Author identities stay private and follow the player when a rematch swaps colours.
  const chat = room.chat || [];
  const publicChat = list => list.map(({id, body, at, author}) => ({id, body, at, mine: author === token}));
  if (action === "chat") {
    if (!room.black) return fail(409, "Wait for your friend to join.");
    const body = typeof input.message === "string" ? input.message.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim() : "";
    if (!body || body.length > 200) return fail(400, "Enter 1 to 200 characters.");
    const recent = chat.filter(m => m.author === token && now - m.at < 10000);
    if (recent.length >= 6 || (recent.length && now - recent.at(-1).at < 900))
      return fail(429, "Please wait a moment before sending again.");
    const id = (chat.at(-1)?.id || 0) + 1;
    const messages = [...chat.slice(-49), {id, body, at: now, author: token}];
    let saved = await store.setJSON(code, {...room, chat: messages}, {onlyIfMatch: entry.etag});
    if (!saved.modified) {
      // A simultaneous move may have updated the position. Preserve that newer position.
      const latest = await store.getWithMetadata(code, { type: "json", consistency: "strong" });
      if (latest?.data.expires > now && (latest.data.chat?.at(-1)?.id || 0) === id - 1 &&
          [latest.data.white, latest.data.black].includes(token)) {
        saved = await store.setJSON(code, {...latest.data, chat: messages}, {onlyIfMatch: latest.etag});
      }
    }
    if (!saved.modified) return fail(409, "Room updated. Please send again.");
    return result(200, {code, messages: publicChat(messages)});
  }
  const game = position(room);
  const current = state(code, room, side, now, game);
  const active = current.clock?.active;
  const updatedClock = current.clock ? { ...room.clock, w: current.clock.w, b: current.clock.b } : null;
  if (active && current.clock[active] === 0) {
    const winner = active === "w" ? "b" : "w";
    const canMate = game.board().flat().filter(piece => piece?.color === winner).length > 1;
    return save({ ...room, clock: updatedClock, ending: canMate ? { type: "time", winner } : { type: "draw" } }, side);
  }
  if (action === "state") return result(200, { ...current, opponentAway,
    messages: input.chatAfter === (chat.at(-1)?.id || 0) ? undefined : publicChat(chat) });
  if (action === "rematch") {
    if (!current.ending || input.round !== current.round) return fail(409, "The match changed.");
    if (current.rematch.includes(side)) return result(200, current);
    if (current.rematch.length) {
      return save({ ...room, white: room.black, black: room.white, moves: [], ending: null, drawOffer: null, drawDeclinedFor: null,
        clock: room.clock ? newClock(room.clock.control) : null, round: current.round + 1, rematch: [] }, side === "w" ? "b" : "w");
    }
    return save({ ...room, rematch: [side] }, side);
  }
  if (!["move", "resign", "offer_draw", "accept_draw", "decline_draw"].includes(action)) return fail(400, "Unknown room action.");
  if (!current.ready || current.ending || input.revision !== current.revision)
    return fail(409, "The match changed or is unavailable.");
  if (action === "offer_draw") {
    if (current.drawOffer) return fail(409, "A draw offer is already pending.");
    return save({ ...room, drawOffer: side, drawDeclinedFor: null }, side);
  }
  if (action === "accept_draw" || action === "decline_draw") {
    if (!current.drawOffer || current.drawOffer === side)
      return fail(409, "There is no draw offer to respond to.");
    return action === "accept_draw"
      ? save({ ...room, drawOffer: null, clock: updatedClock, ending: { type: "draw", reason: "agreement" } }, side)
      : save({ ...room, drawOffer: null, drawDeclinedFor: current.drawOffer }, side);
  }
  if (action === "resign")
    return save({ ...room, clock: updatedClock, ending: { type: "resignation", winner: side === "w" ? "b" : "w" } }, side);
  if (side !== current.turn) return fail(409, "Wait for your opponent’s move.");
  const { from, to, promotion } = input.move || {};
  if (typeof from !== "string" || typeof to !== "string" || !/^[a-h][1-8]$/.test(from) ||
      !/^[a-h][1-8]$/.test(to) || (promotion !== undefined && !["q", "r", "b", "n"].includes(promotion)))
    return fail(400, "Invalid move.");
  const played = game.move({ from, to, promotion });
  if (!played) return fail(422, "That move is illegal.");
  if (updatedClock) {
    updatedClock[side] += updatedClock.increment;
    updatedClock.since = now;
  }
  return save({ ...room, clock: updatedClock, drawOffer: current.drawOffer === side ? side : null, drawDeclinedFor: null, moves: [...room.moves, { from, to, promotion: played.promotion }] }, side);
}
