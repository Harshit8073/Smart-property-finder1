const Property = require("../models/Property");

const buildPriceBuckets = (minPrice, maxPrice, bucketCount = 6) => {
  if (minPrice === null || maxPrice === null) {
    return [0, 1_000_000];
  }

  if (minPrice === maxPrice) {
    return [0, maxPrice + 1_000];
  }

  const safeBucketCount = Math.max(bucketCount, 3);
  const spread = maxPrice - minPrice;
  const step = Math.max(Math.ceil(spread / safeBucketCount), 1);
  const start = Math.max(Math.floor(minPrice / step) * step, 0);

  const boundaries = [];
  for (let i = 0; i <= safeBucketCount + 1; i += 1) {
    boundaries.push(start + step * i);
  }

  return boundaries;
};

const formatRange = (from, to) => `Rs ${Number(from).toLocaleString("en-IN")} - Rs ${Number(to).toLocaleString("en-IN")}`;

const getAnalytics = async (req, res, next) => {
  try {
    const [avgPriceByLocation, popularLocations, priceStats, allProperties] = await Promise.all([
      Property.getAveragePriceByLocation(10),
      Property.getPopularLocations(8),
      Property.getPriceAnalytics(),
      Property.getProperties({}, { sortBy: "price", sortOrder: "asc" }),
    ]);

    const boundaries = buildPriceBuckets(priceStats?.minPrice ?? null, priceStats?.maxPrice ?? null);

    const priceDistribution = boundaries
      .slice(0, -1)
      .map((from, index) => {
        const to = boundaries[index + 1];
        const isLastBucket = index === boundaries.length - 2;
        const count = allProperties.filter((property) => {
          const price = Number(property.price);
          return isLastBucket ? price >= from && price <= to : price >= from && price < to;
        }).length;

        return {
          range: formatRange(from, to),
          count,
          from,
          to,
        };
      })
      .filter((bucket) => bucket.count > 0);

    return res.status(200).json({
      avgPriceByLocation,
      popularLocations,
      priceDistribution,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAnalytics,
};
