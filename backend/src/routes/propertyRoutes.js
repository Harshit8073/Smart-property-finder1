const express = require("express");
const {
  getProperties,
  getPropertyById,
  createProperty,
  updateProperty,
  deleteProperty,
  autocompleteLocations,
  nearbyProperties,
  getRecommendations,
  getAdvancedRecommendations,
  toggleFavorite,
  getFavorites,
} = require("../controllers/propertyController");
const { protect, optionalProtect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const router = express.Router();

router.get("/", getProperties);
router.get("/autocomplete", autocompleteLocations);
router.get("/nearby", nearbyProperties);
router.get("/recommendations", getRecommendations);
router.get("/recommend-advanced", optionalProtect, getAdvancedRecommendations);
router.get("/favorites", protect, getFavorites);

router.get("/:id", getPropertyById);
router.post("/", protect, authorizeRoles("Admin"), createProperty);
router.put("/:id", protect, authorizeRoles("Admin"), updateProperty);
router.delete("/:id", protect, authorizeRoles("Admin"), deleteProperty);
router.post("/:id/favorite", protect, toggleFavorite);

module.exports = router;
