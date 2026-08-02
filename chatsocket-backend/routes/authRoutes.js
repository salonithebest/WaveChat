const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit"); // npm install express-rate-limit
const User = require("../models/User");
const auth = require("../middleware/auth");

const router = express.Router();

/* ---------- Validation ---------- */

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_.]{3,20}$/;

function validatePassword(password) {
  if (typeof password !== "string") return "Password is required";
  if (!PASSWORD_REGEX.test(password)) {
    return "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character";
  }
  return null;
}

function validateUsername(username) {
  if (typeof username !== "string") return "Username is required";
  if (!USERNAME_REGEX.test(username)) {
    return "Username must be 3-20 characters (letters, numbers, underscore, dot only)";
  }
  return null;
}

/* ---------- Rate limiting ---------- */

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Please try again later." },
});

router.use(["/register", "/login"], authLimiter);

/* ---------- Account lockout ---------- */

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_TIME_MS = 15 * 60 * 1000;

function isLocked(user) {
  return user.lockUntil && user.lockUntil > Date.now();
}

async function registerFailedAttempt(user) {
  user.loginAttempts = (user.loginAttempts || 0) + 1;
  if (user.loginAttempts >= MAX_FAILED_ATTEMPTS) {
    user.lockUntil = new Date(Date.now() + LOCK_TIME_MS);
  }
  await user.save();
}

async function resetFailedAttempts(user) {
  if (user.loginAttempts || user.lockUntil) {
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();
  }
}

/* ---------- Routes ---------- */

router.post("/register", async (req, res) => {
  try {
    const { username, password } = req.body;

    const usernameErr = validateUsername(username);
    if (usernameErr) return res.status(400).json({ message: usernameErr });

    const passwordErr = validatePassword(password);
    if (passwordErr) return res.status(400).json({ message: passwordErr });

    const existing = await User.findOne({ username });
    if (existing) {
      return res.status(409).json({ message: "Username already taken" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({ username, password: hashedPassword });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

    res.status(201).json({ token, user: { id: user._id, username: user.username } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error during registration" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (typeof username !== "string" || typeof password !== "string") {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    if (isLocked(user)) {
      const minutesLeft = Math.ceil((user.lockUntil - Date.now()) / 60000);
      return res.status(423).json({ message: `Account temporarily locked. Try again in ${minutesLeft} minute(s).` });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      await registerFailedAttempt(user);
      return res.status(401).json({ message: "Invalid credentials" });
    }

    await resetFailedAttempts(user);

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

    res.json({ token, user: { id: user._id, username: user.username } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error during login" });
  }
});

// REPLACE your existing router.get("/users", ...) in authRoutes.js with this:

router.get("/users", auth, async (req, res) => {
  const users = await User.find({ _id: { $ne: req.userId } })
    .select("username isOnline lastSeen settings displayName avatar");

  // Hide isOnline/lastSeen for anyone who's turned off showOnlineStatus
  const sanitized = users.map((u) => {
    const obj = u.toObject();
    if (obj.settings?.showOnlineStatus === false) {
      obj.isOnline = false;
      obj.lastSeen = null;
    }
    delete obj.settings; // don't leak everyone's raw settings to the client
    return obj;
  });

  res.json(sanitized);
});

module.exports = router;