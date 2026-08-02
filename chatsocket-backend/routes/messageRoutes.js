// ============================================================
// 1) UPDATE your existing GET /:otherUserId handler in messageRoutes.js
//    Change the Message.find({ chatId }) line to also exclude
//    messages this user has "deleted for me":
// ============================================================
//
//   const messages = await Message.find({
//     chatId,
//     deletedFor: { $ne: myId },     // <-- add this line
//   })
//     .sort({ createdAt: -1 })
//     .skip(skip)
//     .limit(limit);
//
// Nothing else in that handler needs to change — deletedForEveryone
// messages should still come through (with text: "" ), so the
// frontend can render the "This message was deleted" placeholder
// instead of the real content.


// ============================================================
// 2) ADD this new search route to messageRoutes.js
//    GET /api/messages/search/:otherUserId?q=searchterm
// ============================================================

router.get("/search/:otherUserId", auth, async (req, res) => {
  try {
    const myId = req.userId;
    const { otherUserId } = req.params;
    const { q } = req.query;

    if (!q || !q.trim()) {
      return res.status(400).json({ message: "Search query is required" });
    }

    const chatId = Message.buildChatId(myId, otherUserId);

    const results = await Message.find({
      chatId,
      deletedFor: { $ne: myId },
      deletedForEveryone: false,
      $text: { $search: q.trim() },
    })
      .sort({ score: { $meta: "textScore" } })
      .limit(50);

    res.json(results);
  } catch (err) {
    console.error("message search error:", err);
    res.status(500).json({ message: "Server error during search" });
  }
});