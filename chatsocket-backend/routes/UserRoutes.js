const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const {
  getMe,
  updateProfile,
  updateSettings,
  changePassword,
  deleteAccount,
} = require("../controllers/userController");

router.get("/me", auth, getMe);
router.put("/me", auth, updateProfile);
router.put("/me/settings", auth, updateSettings);
router.put("/me/password", auth, changePassword);
router.delete("/me", auth, deleteAccount);

module.exports = router;