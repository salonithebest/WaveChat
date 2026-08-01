const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Message = require("../models/Message");

// Keeps track of who is currently online: userId -> socketId
const onlineUsers = new Map();

function socketHandler(io) {
  // --- Authenticate every socket connection with the same JWT used on REST ---
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication error: no token"));
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;
      next();
    } catch (err) {
      next(new Error("Authentication error: invalid token"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.userId;
    console.log(`User connected: ${userId} (socket ${socket.id})`);

    onlineUsers.set(userId, socket.id);
    socket.join(userId); // personal room, makes targeting a user by id easy

    await User.findByIdAndUpdate(userId, { isOnline: true });
    socket.broadcast.emit("user_online", { userId });

    // ---------------------------------------------------------------
    // ONE-TO-ONE MESSAGE
    // payload: { to: recipientUserId, text: "hello" }
    // ---------------------------------------------------------------
    socket.on("private_message", async ({ to, text }, ack) => {
      if (!to || !text?.trim()) return;

      try {
        const chatId = Message.buildChatId(userId, to);

        const message = await Message.create({
          chatId,
          sender: userId,
          recipient: to,
          text: text.trim(),
          status: "sent",
        });

        // Acknowledge back to the sender immediately (their own tick UI)
        if (typeof ack === "function") ack({ status: "ok", message });

        const recipientSocketId = onlineUsers.get(to);
        if (recipientSocketId) {
          // Recipient is online -> deliver instantly and bump status
          io.to(to).emit("receive_message", message);

          message.status = "delivered";
          await message.save();

          // Tell the sender their message just got the "delivered" tick
          io.to(userId).emit("message_status_update", {
            messageId: message._id,
            status: "delivered",
          });
        }
        // If recipient is offline, message stays "sent" (single tick)
        // until they come online and fetch/see it.
      } catch (err) {
        console.error("private_message error:", err);
        if (typeof ack === "function") ack({ status: "error", error: err.message });
      }
    });

    // ---------------------------------------------------------------
    // SEEN TICKS — call this when the recipient actually opens/views
    // the chat thread. payload: { chatWith: otherUserId }
    // ---------------------------------------------------------------
    socket.on("message_seen", async ({ chatWith }) => {
      if (!chatWith) return;
      const chatId = Message.buildChatId(userId, chatWith);

      const result = await Message.updateMany(
        { chatId, recipient: userId, status: { $ne: "seen" } },
        { $set: { status: "seen" } }
      );

      if (result.modifiedCount > 0) {
        // Notify the original sender their messages have been seen
        io.to(chatWith).emit("message_status_update", {
          chatId,
          status: "seen",
          seenBy: userId,
        });
      }
    });

    // ---------------------------------------------------------------
    // TYPING INDICATOR
    // payload: { to: otherUserId }
    // ---------------------------------------------------------------
    socket.on("typing", ({ to }) => {
      if (!to) return;
      io.to(to).emit("typing", { from: userId });
    });

    socket.on("stop_typing", ({ to }) => {
      if (!to) return;
      io.to(to).emit("stop_typing", { from: userId });
    });

    // ---------------------------------------------------------------
    // REACTIONS
    // payload: { messageId, emoji }
    // Clicking the same emoji again removes it; a different emoji
    // replaces the user's existing reaction on that message.
    // ---------------------------------------------------------------
    socket.on("react_message", async ({ messageId, emoji }) => {
      if (!messageId || !emoji) return;
      try {
        const message = await Message.findById(messageId);
        if (!message) return;

        const existingIndex = message.reactions.findIndex(
          (r) => r.user.toString() === userId
        );

        if (existingIndex !== -1) {
          if (message.reactions[existingIndex].emoji === emoji) {
            message.reactions.splice(existingIndex, 1);
          } else {
            message.reactions[existingIndex].emoji = emoji;
          }
        } else {
          message.reactions.push({ user: userId, emoji });
        }

        await message.save();

        const payload = { messageId: message._id, reactions: message.reactions };
        io.to(message.sender.toString()).emit("reaction_update", payload);
        io.to(message.recipient.toString()).emit("reaction_update", payload);
      } catch (err) {
        console.error("react_message error:", err);
      }
    });

    // ---------------------------------------------------------------
    // DISCONNECT
    // ---------------------------------------------------------------
    socket.on("disconnect", async () => {
      console.log(`User disconnected: ${userId}`);
      onlineUsers.delete(userId);
      await User.findByIdAndUpdate(userId, {
        isOnline: false,
        lastSeen: new Date(),
      });
      socket.broadcast.emit("user_offline", { userId, lastSeen: new Date() });
    });
  });
}

module.exports = socketHandler;