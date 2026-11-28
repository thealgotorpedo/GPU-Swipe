const mongoose = require("mongoose");
const Listing = require("../models/Listing");
const GraphicsCard = require("../models/GraphicsCard");
const Conversation = require("../models/Conversation");
const User = require("../models/User");
const { publicProfile } = require("./profile");
module.exports = (app, requireAuth, presentListing) => {
  app.param("listingId", (req, res, next, id) => {
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ error: "Invalid listing ID." });
    next();
  });
  app.get("/api/listings/:listingId", requireAuth, async (req, res) => {
    const listing = await Listing.findById(req.params.listingId);
    if (!listing) return res.status(404).json({ error: "Listing not found." });
    const history = { listingId: listing._id, buyerId: req.user._id, sellerId: listing.sellerId };
    const [card, seller, open, closed] = await Promise.all([
      GraphicsCard.findById(listing.graphicsCardId), User.findById(listing.sellerId),
      Conversation.exists({ ...history, isClosed: false }),
      Conversation.exists({ ...history, isClosed: true })
    ]);
    if (seller) seller.sellerRating = await require("./ratings").sellerRating(seller._id);
    res.json({
      ...presentListing(listing, card),
      seller: seller && !seller.isDisabled ? publicProfile(seller) : null,
      activeConversationId: open?._id.toString() ?? null,
      hasClosedConversation: Boolean(closed)
    });
  });
  app.delete("/api/listings/:listingId", requireAuth, async (req, res) => {
    const owned = { _id: req.params.listingId, sellerId: req.user._id };
    if (await Listing.findOneAndDelete({ ...owned, status: "active" })) return res.sendStatus(204);
    if (await Listing.exists(owned)) return res.status(409).json({ error: "Only active listings can be deleted." });
    res.status(404).json({ error: "Listing not found or not owned by you." });
  });

  app.patch("/api/listings/:listingId/status", requireAuth, async (req, res) => {
    if (!["active", "sold"].includes(req.body?.status)) {
      return res.status(400).json({ error: "Status must be active or sold." });
    }
    const listing = await Listing.findOneAndUpdate(
      { _id: req.params.listingId, sellerId: req.user._id },
      { $set: { status: req.body.status } }, { new: true, runValidators: true }
    );
    if (!listing) return res.status(404).json({ error: "Listing not found or not owned by you." });
    res.json({ status: listing.status });
  });
};
