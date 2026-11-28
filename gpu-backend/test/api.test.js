const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const { app } = require("../Server");
const User = require("../models/User");
const Listing = require("../models/Listing");
const GraphicsCard = require("../models/GraphicsCard");
const Rating = require("../models/Rating");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const MeetupSuggestion = require("../models/MeetupSuggestion");
const { validImage } = require("../utils/images");
const id = new mongoose.Types.ObjectId();
const listingId = new mongoose.Types.ObjectId();
const sellerId = new mongoose.Types.ObjectId();
const user = { _id: id, username: "buyer", email: "private@example.com", tokenVersion: 0 };
let server, base;
const originals = [];
function stub(object, key, value) { originals.push([object, key, object[key]]); object[key] = value; }
function restore() { while (originals.length) { const [obj, key, value] = originals.pop(); obj[key] = value; } }
before(async () => {
  process.env.JWT_SECRET = "test-only-secret";
  server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
async function request(path, { method = "GET", body, auth = true, version = 0 } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) headers.Authorization = `Bearer ${jwt.sign({ sub: id.toString(), version }, process.env.JWT_SECRET)}`;
  const response = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, data: response.status === 204 ? null : await response.json() };
}
test("messaging and meetup data models", () => {
  assert.equal(Conversation.schema.options.collection, "conversations");
  assert.equal(Message.schema.options.collection, "messages");
  assert.equal(MeetupSuggestion.schema.options.collection, "meetupSuggestions");

  assert.equal(Conversation.schema.path("listingId").options.ref, "Listing");
  assert.equal(Conversation.schema.path("buyerId").options.ref, "User");
  assert.equal(Conversation.schema.path("sellerId").options.ref, "User");
  assert.equal(Conversation.schema.path("agreedMeetupSuggestionId").options.ref, "MeetupSuggestion");
  assert.equal(Conversation.schema.path("closedBy").options.ref, "User");

  assert.equal(Message.schema.path("conversationId").options.ref, "Conversation");
  assert.equal(Message.schema.path("senderId").options.ref, "User");
  assert.equal(Message.schema.path("recipientId").options.ref, "User");
  assert.equal(Message.schema.path("body").options.maxlength, 4000);

  assert.equal(MeetupSuggestion.schema.path("conversationId").options.ref, "Conversation");
  assert.equal(MeetupSuggestion.schema.path("suggestedBy").options.ref, "User");
  assert.equal(MeetupSuggestion.schema.path("acceptedBy").options.ref, "User");
  assert.deepEqual(MeetupSuggestion.schema.path("status").options.enum, ["proposed", "accepted", "declined", "withdrawn", "superseded"]);

  const conversation = new Conversation({ listingId: id, buyerId: id, sellerId: id });
  assert.equal(conversation.locationSet, false);
  assert.equal(conversation.agreedMeetupSuggestionId, null);
  assert.equal(conversation.isClosed, false);
  assert.equal(conversation.closedAt, null);
  assert.equal(conversation.closedBy, null);

  const suggestion = new MeetupSuggestion({ conversationId: id, suggestedBy: id, placeName: "Cafe", address: "123 Main St" });
  assert.equal(suggestion.status, "proposed");
  assert.equal(suggestion.notes, "");

  const conversationIndexes = Conversation.schema.indexes();
  assert.ok(conversationIndexes.some(([keys, options]) =>
    keys.listingId === 1 && keys.buyerId === 1 && keys.sellerId === 1 && options.unique
  ));
  assert.ok(conversationIndexes.some(([keys]) => keys.buyerId === 1 && keys.updatedAt === -1));
  assert.ok(conversationIndexes.some(([keys]) => keys.sellerId === 1 && keys.updatedAt === -1));
  assert.ok(Message.schema.indexes().some(([keys]) =>
    keys.conversationId === 1 && keys.createdAt === 1 && keys._id === 1
  ));
  assert.ok(Message.schema.indexes().some(([keys]) => keys.recipientId === 1 && keys.createdAt === -1));
  assert.ok(MeetupSuggestion.schema.indexes().some(([keys, options]) =>
    keys.conversationId === 1 && options.unique && options.partialFilterExpression?.status === "accepted"
  ));

  assert.equal(User.schema.path("conversations"), undefined);
  assert.equal(User.schema.path("messages"), undefined);
});

test("marketplace API authorization and validation", async t => {
  stub(User, "findById", async () => user);
  try {
    await t.test("requires login", async () => assert.equal((await request("/api/listings", { auth: false })).status, 401));
    await t.test("revokes old sessions after reset", async () => assert.equal((await request("/api/profile", { version: 1 })).status, 401));
    await t.test("rejects invalid listing IDs", async () => assert.equal((await request("/api/listings/nope")).status, 400));
    await t.test("search escapes regex and limits results to active listings", async () => {
      let cardFilter, listingFilter;
      stub(GraphicsCard, "find", filter => {
        if (filter.modelName) cardFilter = filter;
        const result = Promise.resolve([]); result.select = async () => [{ _id: sellerId }]; return result;
      });
      stub(Listing, "find", filter => {
        listingFilter = filter;
        return { sort: () => ({ skip: () => ({ limit: async n => { assert.equal(n, 24); return []; } }) }) };
      });
      assert.equal((await request("/api/listings?model=RTX%20.*")).status, 200);
      assert.equal(cardFilter.modelName.$regex, "RTX \\.\\*");
      assert.equal(listingFilter.status, "active");
      await request("/api/listings?mine=true");
      assert.equal(listingFilter.sellerId, id);
    });
    await t.test("rejects mass assignment and invalid public email", async () => {
      let changes;
      stub(User, "findByIdAndUpdate", async (_, update) => { changes = update.$set; return user; });
      stub(Rating, "aggregate", async () => []);
      assert.equal((await request("/api/profile", { method: "PATCH", body: { isAdmin: true, email: "hijack@example.com", bio: "hello" } })).status, 200);
      assert.deepEqual(changes, { bio: "hello" });
      assert.equal((await request("/api/profile", { method: "PATCH", body: { contactEmail: "bad" } })).status, 400);
    });
    await t.test("only owner can mark sold", async () => {
      stub(Listing, "findOneAndUpdate", async filter => { assert.equal(filter.sellerId, id); return null; });
      assert.equal((await request(`/api/listings/${listingId}/status`, { method: "PATCH", body: { status: "sold" } })).status, 404);
      assert.equal((await request(`/api/listings/${listingId}/status`, { method: "PATCH", body: { status: "deleted" } })).status, 400);
    });
    await t.test("only the owner can permanently delete an active listing", async () => {
      stub(Listing, "findOneAndDelete", async filter => {
        assert.deepEqual(filter, { _id: listingId.toString(), sellerId: id, status: "active" });
        return null;
      });
      stub(Listing, "exists", async () => null);
      assert.equal((await request(`/api/listings/${listingId}`, { method: "DELETE" })).status, 404);
      stub(Listing, "exists", async () => ({ _id: listingId }));
      assert.equal((await request(`/api/listings/${listingId}`, { method: "DELETE" })).status, 409);
      stub(Listing, "findOneAndDelete", async () => ({ _id: listingId }));
      assert.equal((await request(`/api/listings/${listingId}`, { method: "DELETE" })).status, 204);
    });
    await t.test("rating validation, self-rating, and duplicates", async () => {
      assert.equal((await request(`/api/listings/${listingId}/rating`, { method: "POST", body: { score: 2.5 } })).status, 400);
      stub(Listing, "findById", async () => ({ _id: listingId, sellerId: id }));
      assert.equal((await request(`/api/listings/${listingId}/rating`, { method: "POST", body: { score: 5 } })).status, 403);
      stub(Listing, "findById", async () => ({ _id: listingId, sellerId }));
      stub(Rating, "create", async () => { throw { code: 11000 }; });
      assert.equal((await request(`/api/listings/${listingId}/rating`, { method: "POST", body: { score: 5 } })).status, 409);
      assert.ok(Rating.schema.indexes().some(([keys, opts]) => keys.listingId && keys.reviewerId && opts.unique));
    });
    await t.test("uploaded photo validation", () => {
      assert.equal(validImage("javascript:alert(1)"), false);
      assert.equal(validImage("data:image/svg+xml;base64,PHN2Zz4="), false);
      assert.equal(validImage("data:image/png;base64,YmFk"), false);
      assert.equal(validImage("https://example.com/card.png"), true);
      assert.equal(validImage("data:image/png;base64,iVBORw0KGgo="), true);
    });
  } finally { restore(); }
});

test("private conversation and messaging endpoints", async t => {
  stub(User, "findById", async () => user);
  stub(Listing, "exists", async () => ({ _id: listingId }));
  try {
    await t.test("requires authentication and validates listing IDs", async () => {
      assert.equal((await request("/api/conversations", { auth: false })).status, 401);
      assert.equal((await request("/api/conversations", { method: "POST", body: { listingId: "bad" } })).status, 400);
    });

    await t.test("does not allow a seller to message themselves", async () => {
      stub(Listing, "findById", async () => ({ _id: listingId, status: "active", sellerId: id }));
      assert.equal((await request("/api/conversations", { method: "POST", body: { listingId: listingId.toString() } })).status, 403);
    });

    await t.test("scopes message history to conversation participants", async () => {
      stub(Conversation, "findOne", async filter => {
        assert.equal(filter._id, listingId.toString());
        assert.ok(filter.$or.some(participant => participant.buyerId === id));
        return null;
      });
      assert.equal((await request(`/api/conversations/${listingId}/messages`)).status, 404);
      assert.equal((await request("/api/conversations/nope/messages")).status, 400);
    });

    await t.test("validates messages and blocks closed conversations", async () => {
      assert.equal((await request(`/api/conversations/${listingId}/messages`, {
        method: "POST", body: { body: "   " }
      })).status, 400);

      stub(Conversation, "findOne", async () => ({
        _id: listingId, buyerId: id, sellerId, isClosed: true
      }));
      assert.equal((await request(`/api/conversations/${listingId}/messages`, {
        method: "POST", body: { body: "Hello" }
      })).status, 409);
    });

    await t.test("stores a message once with the other participant as recipient", async () => {
      const conversation = { _id: listingId, buyerId: id, sellerId, isClosed: false };
      let savedMessage;
      stub(Conversation, "findOne", async () => conversation);
      stub(Message, "create", async fields => {
        savedMessage = fields;
        return { ...fields, _id: new mongoose.Types.ObjectId(), createdAt: new Date("2026-01-01T00:00:00Z") };
      });
      stub(Conversation, "updateOne", async () => ({ modifiedCount: 1 }));
      const result = await request(`/api/conversations/${listingId}/messages`, {
        method: "POST", body: { body: "  Hello there  ", senderId: sellerId.toString() }
      });
      assert.equal(result.status, 201);
      assert.equal(savedMessage.senderId, id);
      assert.equal(savedMessage.recipientId, sellerId);
      assert.equal(savedMessage.body, "Hello there");
      assert.equal(result.data.body, "Hello there");
    });
  } finally { restore(); }
});

test("meetup proposals require agreement from both conversation participants", async t => {
  stub(User, "findById", async () => user);
  stub(Listing, "exists", async () => ({ _id: listingId }));
  const conversation = { _id: listingId, buyerId: id, sellerId, isClosed: false };
  const suggestionId = new mongoose.Types.ObjectId();
  try {
    await t.test("validates suggestion text and rejects closed threads", async () => {
      assert.equal((await request(`/api/conversations/${listingId}/meetups`, {
        method: "POST", body: { placeName: "", address: "123 Main St" }
      })).status, 400);
      stub(Conversation, "findOne", async () => ({ ...conversation, isClosed: true }));
      assert.equal((await request(`/api/conversations/${listingId}/meetups`, {
        method: "POST", body: { placeName: "Library", address: "123 Main St" }
      })).status, 409);
    });

    await t.test("creates a proposal after resetting the current agreement", async () => {
      let proposal;
      stub(Conversation, "findOne", async () => conversation);
      stub(MeetupSuggestion, "updateMany", async (filter, update) => {
        assert.deepEqual(filter.status.$in, ["proposed", "accepted"]);
        assert.equal(update.$set.status, "superseded");
      });
      stub(Conversation, "updateOne", async (_, update) => {
        assert.equal(update.$set.locationSet, false);
        assert.equal(update.$set.agreedMeetupSuggestionId, null);
      });
      stub(MeetupSuggestion, "create", async fields => {
        proposal = fields;
        return { ...fields, _id: suggestionId, createdAt: new Date("2026-01-01T00:00:00Z") };
      });
      const result = await request(`/api/conversations/${listingId}/meetups`, {
        method: "POST", body: { placeName: "  Central Library ", address: " 123 Main St ", notes: " Front entrance " }
      });
      assert.equal(result.status, 201);
      assert.equal(proposal.suggestedBy, id);
      assert.equal(proposal.placeName, "Central Library");
      assert.equal(proposal.address, "123 Main St");
      assert.equal(proposal.notes, "Front entrance");
      assert.equal(result.data.status, "proposed");
      assert.equal(result.data.acceptedBy, null);
    });

    await t.test("proposer cannot provide the second acceptance", async () => {
      stub(Conversation, "findOne", async () => conversation);
      stub(MeetupSuggestion, "findOne", async () => ({
        _id: suggestionId, conversationId: listingId, suggestedBy: id, status: "proposed"
      }));
      assert.equal((await request(`/api/conversations/${listingId}/meetups/${suggestionId}/accept`, {
        method: "POST"
      })).status, 403);
    });

    await t.test("other participant accepts and sets the agreed location", async () => {
      let acceptedBy, conversationChanges;
      stub(Conversation, "findOne", async () => conversation);
      stub(MeetupSuggestion, "findOne", async () => ({
        _id: suggestionId, conversationId: listingId, suggestedBy: sellerId, status: "proposed"
      }));
      stub(MeetupSuggestion, "findOneAndUpdate", async (filter, update) => {
        assert.equal(filter.status, "proposed");
        acceptedBy = update.$set.acceptedBy;
        return { _id: suggestionId, conversationId: listingId, suggestedBy: sellerId, acceptedBy, placeName: "Library", address: "123 Main St", notes: "", status: "accepted" };
      });
      stub(Conversation, "findOneAndUpdate", async (filter, update) => {
        assert.equal(filter.isClosed, false);
        conversationChanges = update.$set;
        return { ...conversation, locationSet: true, agreedMeetupSuggestionId: suggestionId };
      });
      const result = await request(`/api/conversations/${listingId}/meetups/${suggestionId}/accept`, { method: "POST" });
      assert.equal(result.status, 200);
      assert.equal(acceptedBy, id);
      assert.equal(conversationChanges.locationSet, true);
      assert.equal(conversationChanges.agreedMeetupSuggestionId, suggestionId);
      assert.equal(result.data.locationSet, true);
    });
  } finally { restore(); }
});

test("password reset sends link, stores only hash, and atomically consumes token", async () => {
  process.env.RESEND_API_KEY = "test";
  process.env.RESET_EMAIL_FROM = "test@example.com";
  process.env.FRONTEND_URL = "https://market.example.com";
  const realFetch = global.fetch;
  let stored, mail, consumed;
  stub(User, "findOne", async () => user);
  stub(User, "updateOne", async (_, update) => { stored = update.$set; });
  stub(global, "fetch", async (url, options) => {
    if (url === "https://api.resend.com/emails") { mail = JSON.parse(options.body); return { ok: true }; }
    return realFetch(url, options);
  });
  stub(User, "findOneAndUpdate", async (filter, update) => {
    assert.equal(filter.resetTokenHash, stored.resetTokenHash);
    assert.ok(filter.resetTokenExpires.$gt instanceof Date);
    assert.equal(update.$inc.tokenVersion, 1);
    assert.deepEqual(update.$unset, { resetTokenHash: 1, resetTokenExpires: 1 });
    assert.ok(await bcrypt.compare("new-password", update.$set.passwordHash));
    if (consumed) return null;
    consumed = true; return user;
  });
  try {
    const result = await request("/api/password/forgot", { auth: false, method: "POST", body: { email: user.email } });
    assert.equal(result.status, 200);
    assert.equal(result.data.token, undefined);
    const link = mail.text.match(/https:\/\/\S+/)[0];
    const token = new URL(link).searchParams.get("token");
    assert.equal(stored.resetTokenHash, crypto.createHash("sha256").update(token).digest("hex"));
    const body = { token, password: "new-password" };
    assert.equal((await request("/api/password/reset", { auth: false, method: "POST", body })).status, 200);
    assert.equal((await request("/api/password/reset", { auth: false, method: "POST", body })).status, 400);
    stub(User, "findOne", async () => null);
    const unknown = await request("/api/password/forgot", { auth: false, method: "POST", body: { email: "unknown@example.com" } });
    assert.deepEqual(unknown, result);
  } finally { restore(); }
});

test("conversation index migration installs the new constraint before dropping the old one", async () => {
  const events = [];
  const oldIndex = { name: "previous_unique_index", unique: true, key: { listingId: 1, buyerId: 1, sellerId: 1 } };
  let indexes = [oldIndex];
  stub(Conversation, "createIndexes", async () => {
    assert.ok(Conversation.schema.indexes().some(([keys, options]) =>
      keys.isClosed === 1 && options.unique && options.partialFilterExpression.isClosed === false
    ));
    events.push("create");
  });
  stub(Conversation.collection, "indexes", async () => indexes);
  stub(Conversation.collection, "dropIndex", async name => {
    assert.equal(name, oldIndex.name);
    events.push("drop");
    indexes = [];
  });
  try {
    await Conversation.prepareIndexes();
    await Conversation.prepareIndexes();
    assert.deepEqual(events, ["create", "drop", "create"]);
  } finally { restore(); }
});

test("listing contact history, reopening, and archive access", async t => {
  const threadId = new mongoose.Types.ObjectId();
  const thread = { _id: threadId, buyerId: id, sellerId, listingId, isClosed: false };
  const listing = { _id: listingId, sellerId, status: "active", title: "Card" };
  const route = `/api/conversations/${threadId}`;
  stub(User, "findById", async userId => userId.toString() === id.toString() ? user : null);
  try {
    await t.test("returns listing history for the current buyer", async () => {
      stub(Listing, "findById", async () => listing);
      stub(GraphicsCard, "findById", async () => null);
      stub(Conversation, "exists", async filter => {
        assert.equal(filter.buyerId, id);
        assert.equal(filter.listingId, listingId);
        assert.equal(filter.sellerId, sellerId);
        return { _id: threadId };
      });
      const result = await request(`/api/listings/${listingId}`);
      assert.equal(result.status, 200);
      assert.equal(result.data.activeConversationId, threadId.toString());
      assert.equal(result.data.hasClosedConversation, true);
    });

    await t.test("creates a separate conversation and reuses the winner of a concurrent start", async () => {
      let open = null;
      stub(Conversation, "findOne", async filter => {
        assert.equal(filter.isClosed, false);
        return open;
      });
      stub(Conversation, "create", async filter => {
        assert.equal(filter.isClosed, false);
        assert.equal(filter.buyerId, id);
        return thread;
      });
      const start = () => request("/api/conversations", { method: "POST", body: { listingId: listingId.toString() } });
      const created = await start();
      assert.equal(created.status, 201);
      assert.equal(created.data.id, threadId.toString());
      stub(Conversation, "create", async () => {
        open = thread;
        throw Object.assign(new Error("Duplicate key"), { code: 11000 });
      });
      assert.equal((await start()).data.id, threadId.toString());
      listing.status = "sold";
      assert.equal((await start()).status, 200);
      open = null;
      assert.equal((await start()).status, 404);
      listing.status = "active";
    });

    await t.test("archived threads are read-only and can be hidden by one participant", async () => {
      const hiddenBy = new Set();
      stub(Conversation, "findOne", async filter =>
        hiddenBy.has(filter.hiddenBy.$ne.toString()) ? null : thread);
      stub(Listing, "findById", async () => null);
      stub(Listing, "exists", async () => null);
      stub(Conversation, "updateOne", async (filter, update) => {
        assert.equal(filter.hiddenBy.$ne, id);
        hiddenBy.add(update.$addToSet.hiddenBy.toString());
      });
      const details = await request(route);
      assert.equal(details.data.isClosed, true);
      assert.equal(details.data.isArchived, true);
      assert.equal((await request(`${route}/messages`, { method: "POST", body: { body: "hello" } })).status, 409);
      assert.equal((await request(route, { method: "DELETE" })).status, 204);
      assert.equal((await request(route)).status, 404);
      assert.equal(await require("../routes/conversations").findConversation(threadId.toString(), sellerId), thread);
    });
  } finally { restore(); }
});

test("marks only the viewer's incoming messages through a boundary in the thread", async () => {
  const messageId = new mongoose.Types.ObjectId();
  const createdAt = new Date();
  stub(User, "findById", async () => user);
  stub(Conversation, "findOne", async filter => {
    assert.equal(filter.hiddenBy.$ne, id);
    return { _id: listingId };
  });
  stub(Message, "findOne", async filter => {
    assert.deepEqual(filter, { _id: messageId.toString(), conversationId: listingId.toString() });
    return { _id: messageId, createdAt };
  });
  stub(Message, "updateMany", async (filter, update) => {
    assert.equal(filter.recipientId, id);
    assert.equal(filter.conversationId, listingId.toString());
    assert.deepEqual(filter.readAt, { $type: 10 });
    assert.deepEqual(filter.$or, [
      { createdAt: { $lt: createdAt } },
      { createdAt, _id: { $lte: messageId } }
    ]);
    assert.ok(update.$set.readAt instanceof Date);
  });
  try {
    const result = await request(`/api/conversations/${listingId}/read`, {
      method: "PATCH", body: { messageId: messageId.toString() }
    });
    assert.equal(result.status, 204);
  } finally { restore(); }
});
