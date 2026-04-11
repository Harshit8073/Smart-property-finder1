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

const formatRange = (from, to) => `₹${Number(from).toLocaleString("en-IN")} - ₹${Number(to).toLocaleString("en-IN")}`;

const getAnalytics = async (req, res, next) => {
  try {
    const [avgPriceByLocation, popularLocations, priceStats] = await Promise.all([
      Property.aggregate([
        {
          $group: {
            _id: "$location",
            averagePrice: { $avg: "$price" },
            count: { $sum: 1 },
          },
        },
        { $sort: { averagePrice: -1 } },
        { $limit: 10 },
        {
          $project: {
            _id: 0,
            location: "$_id",
            averagePrice: { $round: ["$averagePrice", 0] },
            count: 1,
          },
        },
      ]),
      Property.aggregate([
        {
          $group: {
            _id: "$location",
            value: { $sum: 1 },
          },
        },
        { $sort: { value: -1 } },
        { $limit: 8 },
        {
          $project: {
            _id: 0,
            name: "$_id",
            value: 1,
          },
        },
      ]),
      Property.aggregate([
        {
          $group: {
            _id: null,
            minPrice: { $min: "$price" },
            maxPrice: { $max: "$price" },
          },
        },
      ]),
    ]);

    const stats = priceStats[0] || { minPrice: null, maxPrice: null };
    const boundaries = buildPriceBuckets(stats.minPrice, stats.maxPrice);

    const rawPriceDistribution = await Property.aggregate([
      {
        $bucket: {
          groupBy: "$price",
          boundaries,
          default: "overflow",
          output: {
            count: { $sum: 1 },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const priceDistribution = rawPriceDistribution
      .filter((item) => item._id !== "overflow")
      .map((item, index, arr) => {
        const from = item._id;
        const to = arr[index + 1]?._id || boundaries[index + 1] || from;

        return {
          range: formatRange(from, to),
          count: item.count,
          from,
          to,
        };
      });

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
