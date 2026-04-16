const Property = require("../models/Property");
const {
  parseRuleBasedQuery,
  parseWithOpenAI,
  buildMongoFiltersFromParsedQuery,
} = require("../utils/chatbotParser");

const toResponseMessage = (query, parsedFilters, count, mode) => {
  const chunks = [];

  if (parsedFilters.type) chunks.push(parsedFilters.type);
  if (parsedFilters.location) chunks.push(`in ${parsedFilters.location}`);
  if (parsedFilters.maxPrice) chunks.push(`under Rs ${parsedFilters.maxPrice.toLocaleString("en-IN")}`);
  if (parsedFilters.minPrice) chunks.push(`above Rs ${parsedFilters.minPrice.toLocaleString("en-IN")}`);

  const summary = chunks.length ? chunks.join(" ") : "your criteria";

  if (count === 0) {
    return {
      text: `I could not find properties matching ${summary}. Try relaxing price or location filters.`,
      mode,
      matchedQuery: query,
    };
  }

  return {
    text: `I found ${count} property option(s) for ${summary}.`,
    mode,
    matchedQuery: query,
  };
};

const askPropertyAssistant = async (req, res, next) => {
  try {
    const { query, limit = 12 } = req.body;

    if (!query || !String(query).trim()) {
      return res.status(400).json({ message: "query is required" });
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 12, 1), 30);
    const locationCandidates = await Property.getDistinctLocations("", 1000);

    const ruleParsed = parseRuleBasedQuery(String(query), locationCandidates);

    let finalParsed = { ...ruleParsed };
    let mode = "rule-based";

    const llmParsed = await parseWithOpenAI(String(query), locationCandidates);
    if (llmParsed) {
      finalParsed = {
        ...ruleParsed,
        ...Object.fromEntries(Object.entries(llmParsed).filter(([, value]) => value !== null && value !== "")),
      };
      mode = "llm+rule";
    }

    const propertyFilters = buildMongoFiltersFromParsedQuery(finalParsed);
    const properties = await Property.getProperties(propertyFilters, {
      sortBy: "rating",
      sortOrder: "desc",
      limit: safeLimit,
      offset: 0,
    });

    const assistantMessage = toResponseMessage(String(query), finalParsed, properties.length, mode);

    return res.status(200).json({
      message: assistantMessage,
      parsedFilters: finalParsed,
      properties,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  askPropertyAssistant,
};
