const bcrypt = require("bcryptjs");
const User = require("../models/User");

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}$/;

// GET /api/users/me
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// PUT /api/users/me
exports.updateProfile = async (req, res) => {
  try {
    const { displayName, bio, statusText, avatar } = req.body;

    const update = {};
    if (typeof displayName === "string") update.displayName = displayName.trim().slice(0, 40);
    if (typeof bio === "string") update.bio = bio.trim().slice(0, 160);
    if (typeof statusText === "string") update.statusText = statusText.trim().slice(0, 60);

    if (avatar && typeof avatar === "object") {
      if (typeof avatar.color === "string" && /^#[0-9A-Fa-f]{6}$/.test(avatar.color)) {
        update["avatar.color"] = avatar.color;
      }
      if (typeof avatar.emoji === "string") {
        update["avatar.emoji"] = avatar.emoji.slice(0, 4);
      }
    }

    const user = await User.findByIdAndUpdate(req.userId, { $set: update }, {
      new: true,
      runValidators: true,
    }).select("-password");

    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// PUT /api/users/me/settings
exports.updateSettings = async (req, res) => {
  try {
    const { showOnlineStatus, showReadReceipts, whoCanMessageMe, notifications } = req.body;

    const update = {};
    if (typeof showOnlineStatus === "boolean") update["settings.showOnlineStatus"] = showOnlineStatus;
    if (typeof showReadReceipts === "boolean") update["settings.showReadReceipts"] = showReadReceipts;
    if (typeof notifications === "boolean") update["settings.notifications"] = notifications;
    if (["everyone", "nobody"].includes(whoCanMessageMe)) update["settings.whoCanMessageMe"] = whoCanMessageMe;

    const user = await User.findByIdAndUpdate(req.userId, { $set: update }, {
      new: true,
      runValidators: true,
    }).select("-password");

    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// PUT /api/users/me/password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Both current and new password are required" });
    }
    if (!PASSWORD_REGEX.test(newPassword)) {
      return res.status(400).json({
        message: "New password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a special character",
      });
    }

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Current password is incorrect" });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    res.json({ message: "Password updated successfully" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// DELETE /api/users/me
exports.deleteAccount = async (req, res) => {
  try {
    await User.findByIdAndDelete(req.userId);
    res.json({ message: "Account deleted" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};