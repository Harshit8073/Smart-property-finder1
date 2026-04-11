const calculateRecommendationScore = (property, preferredLocation = "") => {
  // Base AI score from the requirement.
  const baseScore = property.rating * 2 - property.price / 1000;

  // Small location relevance bonus when a preferred location is provided.
  const locationRelevance =
    preferredLocation &&
    property.location.toLowerCase().includes(preferredLocation.toLowerCase())
      ? 1
      : 0;

  return Number((baseScore + locationRelevance).toFixed(3));
};

module.exports = {
  calculateRecommendationScore,
};
