const PROPERTY_TYPE_KEYWORDS = {
  Apartment: ["apartment", "apartments", "flat", "flats", "condo"],
  House: ["house", "home", "independent house"],
  Villa: ["villa", "villas", "bungalow"],
  Studio: ["studio", "studio apartment"],
  Plot: ["plot", "plots", "land"],
  Commercial: ["commercial", "office", "shop", "showroom"],
};

const parseAmount = (rawValue = "") => {
  const input = rawValue.toLowerCase().replace(/,/g, " ").trim();
  const match = input.match(/(\d+(?:\.\d+)?)\s*(k|thousand|lakh|lac|crore|cr|million|m|billion|b)?/i);

  if (!match) return null;

  const value = Number(match[1]);
  const unit = (match[2] || "").toLowerCase();

  if (Number.isNaN(value)) return null;

  const multipliers = {
    k: 1_000,
    thousand: 1_000,
    lakh: 100_000,
    lac: 100_000,
    crore: 10_000_000,
    cr: 10_000_000,
    million: 1_000_000,
    m: 1_000_000,
    billion: 1_000_000_000,
    b: 1_000_000_000,
  };

  return Math.round(value * (multipliers[unit] || 1));
};

const extractPropertyType = (query) => {
  const normalized = query.toLowerCase();

  for (const [type, keywords] of Object.entries(PROPERTY_TYPE_KEYWORDS)) {
    if (keywords.some((keyword) => normalized.includes(keyword))) {
      return type;
    }
  }

  return null;
};

const extractPriceFilters = (query) => {
  const normalized = query.toLowerCase();

  let minPrice = null;
  let maxPrice = null;

  const betweenMatch = normalized.match(
    /between\s+([\d.,]+\s*(?:k|thousand|lakh|lac|crore|cr|million|m|billion|b)?)\s+(?:and|to)\s+([\d.,]+\s*(?:k|thousand|lakh|lac|crore|cr|million|m|billion|b)?)/i
  );

  if (betweenMatch) {
    minPrice = parseAmount(betweenMatch[1]);
    maxPrice = parseAmount(betweenMatch[2]);
  }

  const underMatch = normalized.match(
    /(?:under|below|less than|upto|up to|within)\s+([\d.,]+\s*(?:k|thousand|lakh|lac|crore|cr|million|m|billion|b)?)/i
  );

  if (underMatch) {
    maxPrice = parseAmount(underMatch[1]);
  }

  const overMatch = normalized.match(
    /(?:above|over|more than|at least|min(?:imum)?)\s+([\d.,]+\s*(?:k|thousand|lakh|lac|crore|cr|million|m|billion|b)?)/i
  );

  if (overMatch) {
    minPrice = parseAmount(overMatch[1]);
  }

  if (normalized.includes("cheap") || normalized.includes("budget") || normalized.includes("affordable")) {
    maxPrice = maxPrice || 8_000_000;
  }

  return { minPrice, maxPrice };
};

const extractBedroomsKeyword = (query) => {
  const match = query.toLowerCase().match(/(\d+)\s*(?:bhk|bed|bedroom)/i);
  if (!match) return null;
  return `${match[1]} bhk`;
};

const scoreLocationMatch = (query, location) => {
  const normalizedQuery = query.toLowerCase();
  const normalizedLocation = location.toLowerCase();
  const primaryLocation = normalizedLocation.split(",")[0].trim();

  if (normalizedQuery.includes(normalizedLocation)) return 3;
  if (normalizedQuery.includes(primaryLocation)) return 2;

  const locationTokens = primaryLocation.split(/\s+/).filter(Boolean);
  const matchedTokenCount = locationTokens.filter((token) => normalizedQuery.includes(token)).length;

  if (!matchedTokenCount) return 0;
  return 1 + matchedTokenCount / locationTokens.length;
};

const extractLocation = (query, locationCandidates = []) => {
  if (!locationCandidates.length) {
    const prepositionMatch = query.match(
      /(?:in|at|near|around)\s+([a-zA-Z\s]+?)(?=\s+(?:under|below|over|above|with|for|and|$)|$)/i
    );
    return prepositionMatch ? prepositionMatch[1].trim() : null;
  }

  const scoredCandidates = locationCandidates
    .map((location) => ({
      location,
      score: scoreLocationMatch(query, location),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scoredCandidates[0]?.location || null;
};

const parseRuleBasedQuery = (query, locationCandidates = []) => {
  const location = extractLocation(query, locationCandidates);
  const type = extractPropertyType(query);
  const { minPrice, maxPrice } = extractPriceFilters(query);
  const bedroomsKeyword = extractBedroomsKeyword(query);

  const normalized = query.toLowerCase();
  const minRating = normalized.includes("best") || normalized.includes("top") ? 4 : null;

  return {
    location,
    type,
    minPrice,
    maxPrice,
    minRating,
    bedroomsKeyword,
  };
};

const buildMongoFiltersFromParsedQuery = (parsed = {}) => {
  const filter = {};

  if (parsed.location) {
    filter.location = { $regex: parsed.location, $options: "i" };
  }

  if (parsed.type) {
    filter.type = parsed.type;
  }

  if (parsed.minPrice !== null || parsed.maxPrice !== null) {
    filter.price = {};
    if (parsed.minPrice !== null) filter.price.$gte = Number(parsed.minPrice);
    if (parsed.maxPrice !== null) filter.price.$lte = Number(parsed.maxPrice);
  }

  if (parsed.minRating !== null) {
    filter.rating = { $gte: Number(parsed.minRating) };
  }

  if (parsed.bedroomsKeyword) {
    filter.$or = [
      { title: { $regex: parsed.bedroomsKeyword, $options: "i" } },
      { description: { $regex: parsed.bedroomsKeyword, $options: "i" } },
    ];
  }

  return filter;
};

const parseWithOpenAI = async (query, locationCandidates = []) => {
  if (!process.env.OPENAI_API_KEY) {
    return null;
  }

  const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";

  const prompt = `Extract property search filters from this user query and return only JSON.\n\nQuery: ${query}\n\nLocations you may use: ${locationCandidates.join(", ")}\n\nReturn strict JSON with keys: location, type, minPrice, maxPrice, minRating, bedroomsKeyword. Use null for missing values.`;

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      input: prompt,
      max_output_tokens: 200,
      text: {
        format: {
          type: "json_object",
        },
      },
    }),
  });

  if (!response.ok) {
    return null;
  }

  const payload = await response.json();
  const outputText = payload.output_text;

  if (!outputText) return null;

  try {
    const parsed = JSON.parse(outputText);
    return {
      location: parsed.location || null,
      type: parsed.type || null,
      minPrice: parsed.minPrice !== undefined && parsed.minPrice !== null ? Number(parsed.minPrice) : null,
      maxPrice: parsed.maxPrice !== undefined && parsed.maxPrice !== null ? Number(parsed.maxPrice) : null,
      minRating: parsed.minRating !== undefined && parsed.minRating !== null ? Number(parsed.minRating) : null,
      bedroomsKeyword: parsed.bedroomsKeyword || null,
    };
  } catch {
    return null;
  }
};

module.exports = {
  parseRuleBasedQuery,
  parseWithOpenAI,
  buildMongoFiltersFromParsedQuery,
};
