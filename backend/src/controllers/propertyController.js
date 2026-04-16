const Property = require("../models/Property");
const User = require("../models/User");
const Favorite = require("../models/Favorite");
const { calculateRecommendationScore } = require("../utils/recommendation");

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const normalizeText = (value = "") =>
  String(value)
    .toLowerCase()
    .trim();

const scoreByPriceSimilarity = (price, targetPrice) => {
  if (!targetPrice || targetPrice <= 0) return 0;
  const diffRatio = Math.abs(price - targetPrice) / targetPrice;
  return clamp(1 - diffRatio, 0, 1);
};

const computeContentScore = (property, context = {}) => {
  let score = 0;

  if (context.location) {
    const queryLocation = normalizeText(context.location);
    const propertyLocation = normalizeText(property.location);

    if (propertyLocation === queryLocation) score += 3;
    else if (propertyLocation.includes(queryLocation) || queryLocation.includes(propertyLocation)) score += 2;
  }

  if (context.type && property.type === context.type) {
    score += 2;
  }

  if (context.price) {
    score += scoreByPriceSimilarity(property.price, context.price) * 2;
  }

  if (context.maxPrice && property.price <= context.maxPrice) {
    score += 1;
  }

  score += (property.rating || 0) / 5;

  return Number(score.toFixed(4));
};

const createPreferenceProfile = (favoriteProperties = []) => {
  if (!favoriteProperties.length) {
    return {
      locations: new Set(),
      types: new Set(),
      avgPrice: null,
    };
  }

  const locationCounts = new Map();
  const typeCounts = new Map();
  let totalPrice = 0;

  favoriteProperties.forEach((property) => {
    if (!property) return;

    locationCounts.set(property.location, (locationCounts.get(property.location) || 0) + 1);
    typeCounts.set(property.type, (typeCounts.get(property.type) || 0) + 1);
    totalPrice += Number(property.price || 0);
  });

  const topLocations = [...locationCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([location]) => location);

  const topTypes = [...typeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([type]) => type);

  return {
    locations: new Set(topLocations),
    types: new Set(topTypes),
    avgPrice: totalPrice / favoriteProperties.length,
  };
};

const overlapRatio = (setA, setB) => {
  if (!setA.size || !setB.size) return 0;

  const shared = [...setA].filter((item) => setB.has(item)).length;
  return shared / Math.max(setA.size, setB.size);
};

const groupFavoritesByUser = (favoriteMappings = []) =>
  favoriteMappings.reduce((acc, item) => {
    const userId = String(item.user_id);
    if (!acc.has(userId)) {
      acc.set(userId, new Set());
    }
    acc.get(userId).add(String(item.property_id));
    return acc;
  }, new Map());

const getProperties = async (req, res, next) => {
  try {
    const {
      location,
      minPrice,
      maxPrice,
      type,
      minRating,
      sortBy = "created_at",
      sortOrder = "desc",
      page = 1,
      limit = 12,
    } = req.query;

    const filter = {};
    if (location) filter.location = location;
    if (minPrice) filter.minPrice = minPrice;
    if (maxPrice) filter.maxPrice = maxPrice;
    if (type) filter.type = String(type).split(",").map((item) => item.trim()).filter(Boolean);
    if (minRating) filter.minRating = minRating;

    const allowedSortFields = ["created_at", "price", "rating", "title", "id"];
    const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : "created_at";
    const safeSortOrder = sortOrder === "asc" ? "asc" : "desc";
    const safePage = Math.max(Number(page) || 1, 1);
    const safeLimit = Math.min(Math.max(Number(limit) || 12, 1), 100);
    const offset = (safePage - 1) * safeLimit;

    const [properties, total] = await Promise.all([
      Property.getProperties(filter, {
        sortBy: safeSortBy,
        sortOrder: safeSortOrder,
        limit: safeLimit,
        offset,
      }),
      Property.countProperties(filter),
    ]);

    return res.status(200).json({
      data: properties,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(Math.ceil(total / safeLimit), 1),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getPropertyById = async (req, res, next) => {
  try {
    const property = await Property.getPropertyById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: "Property not found" });
    }
    return res.status(200).json(property);
  } catch (error) {
    next(error);
  }
};

const createProperty = async (req, res, next) => {
  try {
    const { title, description, location, price, type, rating, lat, lng, image_url } = req.body;
    if (!title || !location || !price || !type || rating === undefined || lat === undefined || lng === undefined) {
      return res.status(400).json({
        message: "title, location, price, type, rating, lat, and lng are required",
      });
    }

    const property = await Property.createProperty({
      title,
      description,
      location,
      price: Number(price),
      type,
      rating: Number(rating),
      lat: Number(lat),
      lng: Number(lng),
      image_url,
      owner_id: req.user.id,
    });

    return res.status(201).json(property);
  } catch (error) {
    next(error);
  }
};

const updateProperty = async (req, res, next) => {
  try {
    const property = await Property.getPropertyById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: "Property not found" });
    }

    const updatableFields = ["title", "description", "location", "price", "type", "rating", "lat", "lng", "image_url"];
    const updateData = {};

    updatableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    if (updateData.price !== undefined) updateData.price = Number(updateData.price);
    if (updateData.rating !== undefined) updateData.rating = Number(updateData.rating);
    if (updateData.lat !== undefined) updateData.lat = Number(updateData.lat);
    if (updateData.lng !== undefined) updateData.lng = Number(updateData.lng);

    const updatedProperty = await Property.updateProperty(req.params.id, updateData);
    return res.status(200).json(updatedProperty);
  } catch (error) {
    next(error);
  }
};

const deleteProperty = async (req, res, next) => {
  try {
    const property = await Property.getPropertyById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: "Property not found" });
    }

    await Property.deleteProperty(req.params.id);
    return res.status(200).json({ message: "Property deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const autocompleteLocations = async (req, res, next) => {
  try {
    const { q = "" } = req.query;

    if (!q.trim()) {
      return res.status(200).json([]);
    }

    const suggestions = await Property.getDistinctLocations(q, 10);
    return res.status(200).json(suggestions);
  } catch (error) {
    next(error);
  }
};

const nearbyProperties = async (req, res, next) => {
  try {
    const { lat, lng, radiusKm = 10 } = req.query;

    if (lat === undefined || lng === undefined) {
      return res.status(400).json({ message: "lat and lng are required query parameters" });
    }

    const numericLat = Number(lat);
    const numericLng = Number(lng);
    const numericRadiusKm = Number(radiusKm);

    if (Number.isNaN(numericLat) || Number.isNaN(numericLng) || Number.isNaN(numericRadiusKm)) {
      return res.status(400).json({ message: "lat, lng, and radiusKm must be valid numbers" });
    }

    const properties = await Property.getNearbyProperties(numericLat, numericLng, numericRadiusKm, 50);
    return res.status(200).json(properties);
  } catch (error) {
    next(error);
  }
};

const getRecommendations = async (req, res, next) => {
  try {
    const { preferredLocation = "" } = req.query;
    const properties = await Property.getProperties({}, { sortBy: "rating", sortOrder: "desc" });

    const ranked = properties
      .map((property) => ({
        ...property,
        score: calculateRecommendationScore(property, preferredLocation),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    return res.status(200).json(ranked);
  } catch (error) {
    next(error);
  }
};

const getAdvancedRecommendations = async (req, res, next) => {
  try {
    const { propertyId, preferredLocation, preferredType, preferredMaxPrice, limit = 5 } = req.query;
    const safeLimit = Math.min(Math.max(Number(limit) || 5, 1), 20);

    let targetProperty = null;
    if (propertyId) {
      targetProperty = await Property.getPropertyById(propertyId);
      if (!targetProperty) {
        return res.status(404).json({ message: "Reference property not found" });
      }
    }

    const recommendationContext = {
      location: preferredLocation || targetProperty?.location,
      type: preferredType || targetProperty?.type,
      price: preferredMaxPrice !== undefined ? Number(preferredMaxPrice) : targetProperty?.price,
      maxPrice: preferredMaxPrice !== undefined ? Number(preferredMaxPrice) : null,
    };

    const allProperties = await Property.getProperties({}, { sortBy: "rating", sortOrder: "desc" });
    const propertyById = new Map(allProperties.map((property) => [String(property.id), property]));
    const currentUserId = req.user?.id ? String(req.user.id) : null;

    let currentUserFavorites = [];
    let currentFavoriteIds = new Set();
    let preferenceProfile = {
      locations: new Set(),
      types: new Set(),
      avgPrice: null,
    };

    if (currentUserId) {
      currentUserFavorites = await Favorite.getFavoritesByUser(currentUserId);
      currentFavoriteIds = new Set(currentUserFavorites.map((property) => String(property.id)));
      preferenceProfile = createPreferenceProfile(currentUserFavorites);
    }

    const collaborativeBoost = new Map();

    if (currentUserId && currentUserFavorites.length > 0) {
      const [otherUsers, favoriteMappings] = await Promise.all([
        User.getUsersExcluding(currentUserId),
        Favorite.getAllFavoriteMappings(),
      ]);

      const favoritesByUser = groupFavoritesByUser(favoriteMappings);
      const myFavoriteIds = new Set(currentUserFavorites.map((property) => String(property.id)));

      otherUsers.forEach((otherUser) => {
        const otherFavoriteIds = favoritesByUser.get(String(otherUser.id)) || new Set();
        if (!otherFavoriteIds.size) return;

        const otherFavorites = [...otherFavoriteIds]
          .map((favoriteId) => propertyById.get(String(favoriteId)))
          .filter(Boolean);
        if (!otherFavorites.length) return;

        const sharedFavorites = [...myFavoriteIds].filter((id) => otherFavoriteIds.has(id));
        const unionCount = new Set([...myFavoriteIds, ...otherFavoriteIds]).size || 1;
        const favoriteSimilarity = sharedFavorites.length / unionCount;

        const otherProfile = createPreferenceProfile(otherFavorites);
        const locationSimilarity = overlapRatio(preferenceProfile.locations, otherProfile.locations);
        const typeSimilarity = overlapRatio(preferenceProfile.types, otherProfile.types);

        const similarityScore = favoriteSimilarity * 0.5 + locationSimilarity * 0.3 + typeSimilarity * 0.2;
        if (similarityScore <= 0) return;

        otherFavorites.forEach((property) => {
          const propertyIdValue = String(property.id);
          if (currentFavoriteIds.has(propertyIdValue)) return;

          collaborativeBoost.set(
            propertyIdValue,
            (collaborativeBoost.get(propertyIdValue) || 0) + similarityScore * 3
          );
        });
      });
    }

    const ranked = allProperties
      .filter((property) => (targetProperty ? String(property.id) !== String(targetProperty.id) : true))
      .map((property) => {
        const contentScore = computeContentScore(property, recommendationContext);
        let preferenceScore = 0;

        if (currentUserId && !currentFavoriteIds.has(String(property.id))) {
          if (preferenceProfile.locations.has(property.location)) preferenceScore += 1.5;
          if (preferenceProfile.types.has(property.type)) preferenceScore += 1.5;
          if (preferenceProfile.avgPrice) {
            preferenceScore += scoreByPriceSimilarity(property.price, preferenceProfile.avgPrice);
          }
        }

        const collaborativeScore = collaborativeBoost.get(String(property.id)) || 0;
        const userBasedScore = preferenceScore + collaborativeScore;
        const finalScore = currentUserId ? contentScore * 0.55 + userBasedScore * 0.45 : contentScore;

        return {
          ...property,
          score: Number(finalScore.toFixed(4)),
          scoreBreakdown: {
            content: Number(contentScore.toFixed(4)),
            userBased: Number(userBasedScore.toFixed(4)),
          },
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, safeLimit);

    return res.status(200).json({
      mode: currentUserId ? "hybrid-content-user" : "content-based",
      context: recommendationContext,
      data: ranked,
    });
  } catch (error) {
    next(error);
  }
};

const toggleFavorite = async (req, res, next) => {
  try {
    const property = await Property.getPropertyById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: "Property not found" });
    }

    const userId = req.user.id;
    const propertyId = req.params.id;
    const exists = await Favorite.isFavorite(userId, propertyId);
    let message = "Added to favorites";

    if (exists) {
      await Favorite.removeFavorite(userId, propertyId);
      message = "Removed from favorites";
    } else {
      await Favorite.addFavorite(userId, propertyId);
    }

    const favorites = await Favorite.getFavoritesByUser(userId);
    return res.status(200).json({
      message,
      favorites,
    });
  } catch (error) {
    next(error);
  }
};

const getFavorites = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const favorites = await Favorite.getFavoritesByUser(userId);
    return res.status(200).json(favorites);
  } catch (error) {
    next(error);
  }
};

module.exports = {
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
};
