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
  },
  { timestamps: true }
);

// Helper to build a consistent chatId for any pair of user ids
messageSchema.statics.buildChatId = function (userIdA, userIdB) {
  return [userIdA.toString(), userIdB.toString()].sort().join("_");
};

module.exports = mongoose.model("Message", messageSchema);