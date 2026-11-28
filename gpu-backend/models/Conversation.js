const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      required: true
    },

    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    locationSet: {
      type: Boolean,
      default: false
    },

    agreedMeetupSuggestionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MeetupSuggestion",
      default: null
    },

    isClosed: {
      type: Boolean,
      default: false
    },

    closedAt: {
      type: Date,
      default: null
    },

    hiddenBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    closedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    collection: "conversations",
    timestamps: true,
    autoIndex: false,
    autoCreate: false
  }
);

conversationSchema.index(
  { listingId: 1, buyerId: 1, sellerId: 1, isClosed: 1 },
  { name: "one_open_conversation", unique: true, partialFilterExpression: { isClosed: false } }
);
conversationSchema.index({ buyerId: 1, updatedAt: -1 });
conversationSchema.index({ sellerId: 1, updatedAt: -1 });

conversationSchema.statics.prepareIndexes = async function () {
  await this.createIndexes();
  // The replacement is in place before the old constraint is removed.
  for (const index of await this.collection.indexes()) {
    if (index.unique && Object.keys(index.key).join(",") === "listingId,buyerId,sellerId") {
      try {
        await this.collection.dropIndex(index.name);
      } catch (error) {
        if (error.code !== 27) throw error;
      }
    }
  }
};

module.exports = mongoose.model("Conversation", conversationSchema);
