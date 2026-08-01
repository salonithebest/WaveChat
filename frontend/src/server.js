require("dotenv").config();
const express = require("express");
const cors = require("cors");
const http = require("http");
const socketIO = require("socket.io");
const connectDB = require("./config/db");
const socketHandler = require("./socket/socketHandler");

const authRoutes = require("./routes/authRoutes");
const messageRoutes = require("./routes/messageRoutes");

// Render (and most hosts) inject PORT automatically — fall back to
// PORT_NO for local dev, then 5000 as a last resort.
const PORT = process.env.PORT || process.env.PORT_NO || 5000;

connectDB();

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.CLIENT_URL || "*" }));

// REST API
app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);

app.get("/", (req, res) => res.send("ChatSocket server is running"));
app.get("/api/debug", (req, res) => {
  res.json({
    status: "ok",
    authLoaded: !!authRoutes,
    messageLoaded: !!messageRoutes,
  });
});
const server = http.createServer(app);
const io = socketIO(server, {
  cors: { origin: process.env.CLIENT_URL || "*" },
});

socketHandler(io);

server.listen(PORT, () => {
  console.log(`Server is Listening on port: ${PORT}`);
});
