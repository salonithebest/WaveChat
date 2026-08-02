require("dotenv").config();
const express = require("express");
const cors = require("cors");
const http = require("http");
const socketIO = require("socket.io");
const connectDB = require("./config/db");
const socketHandler = require("./socket/socketHandler");

const authRoutes = require("./routes/authRoutes");
const messageRoutes = require("./routes/MessageRoutes");

const PORT = process.env.PORT || process.env.PORT_NO || 5000;
connectDB();

const app = express();
app.use(express.json());
console.log("CLIENT_URL =", process.env.CLIENT_URL);
//checking guyss
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);
app.use("/api/auth", authRoutes);
app.get("/api/debug", (req, res) => {
  res.json({
    status: "ok",
    routes: ["auth", "messages"],
  });
});
//checking guyss
app._router.stack.forEach((r) => {
  if (r.route) {
    console.log(r.route.path);
  } else if (r.name === "router") {
    r.handle.stack.forEach((h) => {
      if (h.route) {
        console.log("ROUTE:", h.route.path);
      }
    });
  }
});
app.use("/api/messages", messageRoutes);
app.use("/api/users", require("./routes/UserRoutes"));

app.get("/", (req, res) => res.send("ChatSocket server is running"));

const server = http.createServer(app);
const io = socketIO(server, {
  cors: { origin: process.env.CLIENT_URL || "*" },
});

socketHandler(io);

server.listen(PORT, () => {
  console.log(`Server is Listening on port: ${PORT}`);
});