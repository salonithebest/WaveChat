const express = require("express");
const Message = require("../models/Message");
const auth = require("../middleware/auth");

const router = express.Router();

router.get("/:otherUserId", auth, async (req, res) => {
  try {
    const myId = req.userId;
    const { otherUserId } = req.params;
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 50, 500);
    const skip = (page - 1) * limit;
 
    const chatId = Message.buildChatId(myId, otherUserId);

    const messages = await Message.find({ chatId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const totalCount = await Message.countDocuments({ chatId });
    const hasMore = skip + messages.length < totalCount;

    res.json({ messages: messages.reverse(), page, limit, hasMore });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch messages" });
  }
});

module.exports = router;