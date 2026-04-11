const express = require("express");
const { askPropertyAssistant } = require("../controllers/chatbotController");

const router = express.Router();

router.post("/", askPropertyAssistant);

module.exports = router;
