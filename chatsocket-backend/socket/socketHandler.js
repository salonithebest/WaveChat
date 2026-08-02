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

    // Only broadcast presence if this user hasn't hidden their online status
    const me = await User.findById(userId).select("settings");
    if (me?.settings?.showOnlineStatus !== false) {
      socket.broadcast.emit("user_online", { userId });
    }

    // ---------------------------------------------------------------
    // ONE-TO-ONE MESSAGE
    // payload: { to: recipientUserId, text: "hello" }
    // ---------------------------------------------------------------
    socket.on("private_message", async ({ to, text }, ack) => {
      if (!to || !text?.trim()) return;

      try {
        const recipient = await User.findById(to).select("settings");
        if (!recipient) {
          if (typeof ack === "function") ack({ status: "error", error: "Recipient not found" });
          return;
        }

        // Enforce "who can message me"
        if (recipient.settings?.whoCanMessageMe === "nobody") {
          if (typeof ack === "function") {
            ack({ status: "error", error: "This user isn't accepting messages right now" });
          }
          return;
        }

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
        // Only tell the sender their message was seen if the VIEWER
        // (this user) hasn't turned off read receipts. Same reciprocity
        // rule most chat apps use: turn it off, and you stop sharing
        // your own read status too.
        const viewer = await User.findById(userId).select("settings");
        if (viewer?.settings?.showReadReceipts !== false) {
          io.to(chatWith).emit("message_status_update", {
            chatId,
            status: "seen",
            seenBy: userId,
          });
        }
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
    // EDIT MESSAGE
    // payload: { messageId, newText }
    // Only the original sender can edit, and only within a time window.
    // ---------------------------------------------------------------
    const EDIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes — adjust to taste

    socket.on("edit_message", async ({ messageId, newText }, ack) => {
      if (!messageId || !newText?.trim()) {
        if (typeof ack === "function") ack({ status: "error", error: "New text is required" });
        return;
      }
      try {
        const message = await Message.findById(messageId);
        if (!message) {
          if (typeof ack === "function") ack({ status: "error", error: "Message not found" });
          return;
        }
        if (message.sender.toString() !== userId) {
          if (typeof ack === "function") ack({ status: "error", error: "You can only edit your own messages" });
          return;
        }
        if (message.deletedForEveryone) {
          if (typeof ack === "function") ack({ status: "error", error: "Can't edit a deleted message" });
          return;
        }
        if (Date.now() - message.createdAt.getTime() > EDIT_WINDOW_MS) {
          if (typeof ack === "function") ack({ status: "error", error: "Edit window has expired" });
          return;
        }

        message.text = newText.trim();
        message.edited = true;
        message.editedAt = new Date();
        await message.save();

        if (typeof ack === "function") ack({ status: "ok", message });

        const payload = {
          messageId: message._id,
          text: message.text,
          edited: true,
          editedAt: message.editedAt,
        };
        io.to(message.sender.toString()).emit("message_edited", payload);
        io.to(message.recipient.toString()).emit("message_edited", payload);
      } catch (err) {
        console.error("edit_message error:", err);
        if (typeof ack === "function") ack({ status: "error", error: err.message });
      }
    });

    // ---------------------------------------------------------------
    // DELETE MESSAGE
    // payload: { messageId, mode: "me" | "everyone" }
    // "me"        -> hides it only for the requesting user, any time.
    // "everyone"  -> sender only, within a time window, blanks the text
    //                and shows a placeholder to both sides.
    // ---------------------------------------------------------------
    const DELETE_FOR_EVERYONE_WINDOW_MS = 60 * 60 * 1000; // 1 hour

    socket.on("delete_message", async ({ messageId, mode }, ack) => {
      if (!messageId || !["me", "everyone"].includes(mode)) {
        if (typeof ack === "function") ack({ status: "error", error: "Invalid delete request" });
        return;
      }
      try {
        const message = await Message.findById(messageId);
        if (!message) {
          if (typeof ack === "function") ack({ status: "error", error: "Message not found" });
          return;
        }

        if (mode === "me") {
          if (!message.deletedFor.some((id) => id.toString() === userId)) {
            message.deletedFor.push(userId);
            await message.save();
          }
          if (typeof ack === "function") ack({ status: "ok", messageId, mode: "me" });
          return; // only affects this user's own view, nothing to broadcast
        }

        // mode === "everyone"
        if (message.sender.toString() !== userId) {
          if (typeof ack === "function") {
            ack({ status: "error", error: "Only the sender can delete for everyone" });
          }
          return;
        }
        if (Date.now() - message.createdAt.getTime() > DELETE_FOR_EVERYONE_WINDOW_MS) {
          if (typeof ack === "function") ack({ status: "error", error: "Delete-for-everyone window has expired" });
          return;
        }

        message.text = "";
        message.deletedForEveryone = true;
        await message.save();

        if (typeof ack === "function") ack({ status: "ok", messageId, mode: "everyone" });

        const payload = { messageId: message._id };
        io.to(message.sender.toString()).emit("message_deleted", payload);
        io.to(message.recipient.toString()).emit("message_deleted", payload);
      } catch (err) {
        console.error("delete_message error:", err);
        if (typeof ack === "function") ack({ status: "error", error: err.message });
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

      // Same privacy check on the way out
      const me = await User.findById(userId).select("settings");
      if (me?.settings?.showOnlineStatus !== false) {
        socket.broadcast.emit("user_offline", { userId, lastSeen: new Date() });
      }
    });
  });
}

module.exports = socketHandler;