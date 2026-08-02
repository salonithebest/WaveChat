const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },

    isOnline: { type: Boolean, default: false },
    lastSeen: { type: Date, default: Date.now },

    // Profile
    displayName: { type: String, trim: true, maxlength: 40, default: "" },
    bio: { type: String, trim: true, maxlength: 160, default: "" },
    statusText: { type: String, trim: true, maxlength: 60, default: "" },

    avatar: {
      color: { type: String, default: "#9B5DE0" },
      emoji: { type: String, default: "" },
    },

    // Settings
    settings: {
      showOnlineStatus: { type: Boolean, default: true },
      showReadReceipts: { type: Boolean, default: true },
      whoCanMessageMe: { type: String, enum: ["everyone", "nobody"], default: "everyone" },
      notifications: { type: Boolean, default: true },
    },

    // Brute-force lockout
    loginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);