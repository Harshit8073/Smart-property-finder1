const Property = require("../models/Property");
const User = require("../models/User");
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

const getProperties = async (req, res, next) => {
  try {
    const {
      location,
      minPrice,
      maxPrice,
      type,
      minRating,
      sortBy = "createdAt",
      sortOrder = "desc",
      page = 1,
      limit = 12,
    } = req.query;

    const filter = {};

    if (location) {
      filter.location = { $regex: location, $options: "i" };
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    if (type) {
      const selectedTypes = String(type)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      if (selectedTypes.length > 0) {
        filter.type = { $in: selectedTypes };
      }
    }

    if (minRating) {
      filter.rating = { $gte: Number(minRating) };
    }

    const allowedSortFields = ["createdAt", "price", "rating", "title"];
    const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
    const safeSortOrder = sortOrder === "asc" ? 1 : -1;

    const safePage = Math.max(Number(page) || 1, 1);
    const safeLimit = Math.min(Math.max(Number(limit) || 12, 1), 100);
    const skip = (safePage - 1) * safeLimit;

    const [total, properties] = await Promise.all([
      Property.countDocuments(filter),
      Property.find(filter)
        .sort({ [safeSortBy]: safeSortOrder })
        .skip(skip)
        .limit(safeLimit)
        .populate("createdBy", "email role")
        .lean(),
    ]);

    return res.status(200).json({
      data: properties,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getPropertyById = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id).populate("createdBy", "email role").lean();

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
    const { title, description, location, price, type, rating, lat, lng } = req.body;

    if (!title || !location || !price || !type || rating === undefined || lat === undefined || lng === undefined) {
      return res.status(400).json({
        message: "title, location, price, type, rating, lat, and lng are required",
      });
    }

    const property = await Property.create({
      title,
      description,
      location,
      price: Number(price),
      type,
      rating: Number(rating),
      lat: Number(lat),
      lng: Number(lng),
      createdBy: req.user._id,
    });

    return res.status(201).json(property);
  } catch (error) {
    next(error);
  }
};

const updateProperty = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id);

    if (!property) {
      return res.status(404).json({ message: "Property not found" });
    }

    const updatableFields = ["title", "description", "location", "price", "type", "rating", "lat", "lng"];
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

    if (updateData.lat !== undefined || updateData.lng !== undefined) {
      const nextLat = updateData.lat !== undefined ? updateData.lat : property.lat;
      const nextLng = updateData.lng !== undefined ? updateData.lng : property.lng;
      updateData.geoLocation = {
        type: "Point",
        coordinates: [nextLng, nextLat],
      };
    }

    const updatedProperty = await Property.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    return res.status(200).json(updatedProperty);
  } catch (error) {
    next(error);
  }
};

const deleteProperty = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id);

    if (!property) {
      return res.status(404).json({ message: "Property not found" });
    }

    await property.deleteOne();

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

    const suggestions = await Property.aggregate([
      {
        $match: {
          location: {
            $regex: q,
            $options: "i",
          },
        },
      },
      {
        $group: {
          _id: "$location",
        },
      },
      {
        $project: {
          _id: 0,
          value: "$_id",
        },
      },
      {
        $sort: {
          value: 1,
        },
      },
      {
        $limit: 10,
      },
    ]);

    return res.status(200).json(suggestions.map((item) => item.value));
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

    const properties = await Property.find({
      geoLocation: {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [numericLng, numericLat],
          },
          $maxDistance: numericRadiusKm * 1000,
        },
      },
    })
      .limit(50)
      .lean();

    return res.status(200).json(properties);
  } catch (error) {
    next(error);
  }
};

const getRecommendations = async (req, res, next) => {
  try {
    const { preferredLocation = "" } = req.query;
    const properties = await Property.find().lean();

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
      targetProperty = await Property.findById(propertyId).lean();
      if (!targetProperty) {
        return res.status(404).json({ message: "Reference property not found" });
      }
    }

    const recommendationContext = {
      location: preferredLocation || targetProperty?.location,
      type: preferredType || targetProperty?.type,
      price:
        preferredMaxPrice !== undefined
          ? Number(preferredMaxPrice)
          : targetProperty?.price,
      maxPrice: preferredMaxPrice !== undefined ? Number(preferredMaxPrice) : null,
    };

    const allProperties = await Property.find().lean();

    const currentUserId = req.user?._id ? String(req.user._id) : null;

    let currentUserFavorites = [];
    let currentFavoriteIds = new Set();
    let preferenceProfile = {
      locations: new Set(),
      types: new Set(),
      avgPrice: null,
    };

    if (currentUserId) {
      const currentUser = await User.findById(currentUserId)
        .populate("favorites", "_id location type price rating")
        .lean();

      currentUserFavorites = currentUser?.favorites || [];
      currentFavoriteIds = new Set(currentUserFavorites.map((property) => String(property._id)));
      preferenceProfile = createPreferenceProfile(currentUserFavorites);
    }

    const collaborativeBoost = new Map();

    if (currentUserId && currentUserFavorites.length > 0) {
      const otherUsers = await User.find({
        _id: { $ne: currentUserId },
        favorites: { $exists: true, $ne: [] },
      })
        .populate("favorites", "_id location type")
        .lean();

      const myFavoriteIds = new Set(currentUserFavorites.map((property) => String(property._id)));

      otherUsers.forEach((otherUser) => {
        const otherFavorites = otherUser.favorites || [];
        if (!otherFavorites.length) return;

        const otherFavoriteIds = new Set(otherFavorites.map((property) => String(property._id)));

        const sharedFavorites = [...myFavoriteIds].filter((id) => otherFavoriteIds.has(id));
        const unionCount = new Set([...myFavoriteIds, ...otherFavoriteIds]).size || 1;

        const favoriteSimilarity = sharedFavorites.length / unionCount;

        const otherProfile = createPreferenceProfile(otherFavorites);
        const locationSimilarity = overlapRatio(preferenceProfile.locations, otherProfile.locations);
        const typeSimilarity = overlapRatio(preferenceProfile.types, otherProfile.types);

        const similarityScore = favoriteSimilarity * 0.5 + locationSimilarity * 0.3 + typeSimilarity * 0.2;
        if (similarityScore <= 0) return;

        otherFavorites.forEach((property) => {
          const propertyIdValue = String(property._id);
          if (currentFavoriteIds.has(propertyIdValue)) return;

          collaborativeBoost.set(
            propertyIdValue,
            (collaborativeBoost.get(propertyIdValue) || 0) + similarityScore * 3
          );
        });
      });
    }

    const ranked = allProperties
      .filter((property) => (targetProperty ? String(property._id) !== String(targetProperty._id) : true))
      .map((property) => {
        const contentScore = computeContentScore(property, recommendationContext);

        let preferenceScore = 0;

        if (currentUserId && !currentFavoriteIds.has(String(property._id))) {
          if (preferenceProfile.locations.has(property.location)) preferenceScore += 1.5;
          if (preferenceProfile.types.has(property.type)) preferenceScore += 1.5;

          if (preferenceProfile.avgPrice) {
            preferenceScore += scoreByPriceSimilarity(property.price, preferenceProfile.avgPrice);
          }
        }

        const collaborativeScore = collaborativeBoost.get(String(property._id)) || 0;
        const userBasedScore = preferenceScore + collaborativeScore;

        const finalScore = currentUserId
          ? contentScore * 0.55 + userBasedScore * 0.45
          : contentScore;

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
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ message: "Property not found" });
    }

    const user = await User.findById(req.user._id);

    const exists = user.favorites.some((propertyId) => String(propertyId) === req.params.id);

    let message = "Added to favorites";
    if (exists) {
      user.favorites = user.favorites.filter((propertyId) => String(propertyId) !== req.params.id);
      message = "Removed from favorites";
    } else {
      user.favorites.push(req.params.id);
    }

    await user.save();

    return res.status(200).json({
      message,
      favorites: user.favorites,
    });
  } catch (error) {
    next(error);
  }
};

const getFavorites = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate({
      path: "favorites",
      options: { sort: { createdAt: -1 } },
    });

    return res.status(200).json(user.favorites);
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
