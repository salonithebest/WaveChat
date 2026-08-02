const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    // chatId = the two user ids sorted and joined, so both users always
    // land in the same "room" no matter who started the chat
    chatId: { type: String, required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true },
    status: {
      type: String,
      enum: ["sent", "delivered", "seen"],
      default: "sent",
    },
    reactions: {
      type: [
        {
          user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          emoji: String,
        },
      ],
      default: [],
    },

    // ---- NEW: edit tracking ----
    edited: { type: Boolean, default: false },
    editedAt: { type: Date },

    // ---- NEW: delete tracking ----
    // "Delete for me" — list of user ids who've hidden this message
    // on their own side only. The message still exists for the other person.
    deletedFor: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    // "Delete for everyone" — sender wiped it for both sides.
    // We keep the document but blank the text and set this flag,
    // so the UI can render "This message was deleted."
    deletedForEveryone: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Helper to build a consistent chatId for any pair of user ids
messageSchema.statics.buildChatId = function (userIdA, userIdB) {
  return [userIdA.toString(), userIdB.toString()].sort().join("_");
};

// Text index for search — lets Mongo search message content efficiently
messageSchema.index({ text: "text" });

module.exports = mongoose.model("Message", messageSchema);