const db = require("../config/db");

const PROPERTY_TYPES = ["Apartment", "House", "Villa", "Studio", "Plot", "Commercial"];

async function getPropertyById(id) {
  const [rows] = await db.query("SELECT * FROM properties WHERE id = ?", [id]);
  return rows[0] || null;
}

async function getProperties(filter = {}, options = {}) {
  const [allProps] = await db.query("SELECT * FROM properties");
  
  let properties = allProps;
  
  if (filter.location) {
    properties = properties.filter(p => 
      p.location && p.location.toLowerCase().includes(filter.location.toLowerCase())
    );
  }
  
  if (filter.minPrice) {
    properties = properties.filter(p => Number(p.price) >= Number(filter.minPrice));
  }
  
  if (filter.maxPrice) {
    properties = properties.filter(p => Number(p.price) <= Number(filter.maxPrice));
  }
  
  if (filter.type) {
    const types = Array.isArray(filter.type) ? filter.type : [filter.type];
    properties = properties.filter(p => types.includes(p.type));
  }
  
  if (filter.minRating) {
    properties = properties.filter(p => Number(p.rating) >= Number(filter.minRating));
  }
  
  if (filter.bedroomsKeyword) {
    const keyword = filter.bedroomsKeyword.toLowerCase();
    properties = properties.filter(p => 
      (p.title && p.title.toLowerCase().includes(keyword)) ||
      (p.description && p.description.toLowerCase().includes(keyword))
    );
  }
  
  if (options.sortBy) {
    const sortOrder = options.sortOrder === "asc" ? 1 : -1;
    properties.sort((a, b) => {
      const val1 = a[options.sortBy];
      const val2 = b[options.sortBy];
      if (typeof val1 === 'number' && typeof val2 === 'number') {
        return (val1 - val2) * sortOrder;
      }
      return String(val1).localeCompare(String(val2)) * sortOrder;
    });
  }
  
  const offset = options.offset || 0;
  const limit = options.limit;
  
  if (limit) {
    properties = properties.slice(offset, offset + limit);
  } else {
    properties = properties.slice(offset);
  }
  
  return properties;
}

async function countProperties(filter = {}) {
  const [allProps] = await db.query("SELECT * FROM properties");
  
  let count = allProps.length;
  
  if (filter.location) {
    count = allProps.filter(p => 
      p.location && p.location.toLowerCase().includes(filter.location.toLowerCase())
    ).length;
  }
  
  if (filter.minPrice) {
    count = allProps.filter(p => Number(p.price) >= Number(filter.minPrice)).length;
  }
  
  if (filter.maxPrice) {
    count = allProps.filter(p => Number(p.price) <= Number(filter.maxPrice)).length;
  }
  
  if (filter.type) {
    const types = Array.isArray(filter.type) ? filter.type : [filter.type];
    count = allProps.filter(p => types.includes(p.type)).length;
  }
  
  return count;
}

async function getDistinctLocations(search = "", limit = 10) {
  const [allProps] = await db.query("SELECT * FROM properties");
  
  const locations = [...new Set(
    allProps
      .filter(p => p.location && p.location.toLowerCase().includes(search.toLowerCase()))
      .map(p => p.location)
  )].slice(0, limit);
  
  return locations;
}

async function getNearbyProperties(lat, lng, radiusKm = 10, limit = 50) {
  const [allProps] = await db.query("SELECT * FROM properties");
  
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  
  const nearby = allProps
    .map(p => {
      const dLat = toRad(p.lat - lat);
      const dLng = toRad(p.lng - lng);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat)) * Math.cos(toRad(p.lat)) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distance = R * c;
      return { ...p, distance };
    })
    .filter(p => p.distance <= radiusKm)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
  
  return nearby;
}

async function getPriceAnalytics() {
  const [allProps] = await db.query("SELECT * FROM properties");
  
  if (allProps.length === 0) {
    return { minPrice: null, maxPrice: null };
  }
  
  const prices = allProps.map(p => Number(p.price));
  return {
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices)
  };
}

async function getAveragePriceByLocation(limit = 10) {
  const [allProps] = await db.query("SELECT * FROM properties");
  
  const grouped = {};
  allProps.forEach(p => {
    if (!grouped[p.location]) {
      grouped[p.location] = { prices: [], count: 0 };
    }
    grouped[p.location].prices.push(Number(p.price));
    grouped[p.location].count++;
  });
  
  const result = Object.entries(grouped)
    .map(([location, data]) => ({
      location,
      averagePrice: Math.round(data.prices.reduce((a, b) => a + b, 0) / data.prices.length),
      count: data.count
    }))
    .sort((a, b) => b.averagePrice - a.averagePrice)
    .slice(0, limit);
  
  return result;
}

async function getPopularLocations(limit = 8) {
  const [allProps] = await db.query("SELECT * FROM properties");
  
  const grouped = {};
  allProps.forEach(p => {
    grouped[p.location] = (grouped[p.location] || 0) + 1;
  });
  
  const result = Object.entries(grouped)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
    .slice(0, limit);
  
  return result;
}

async function resetProperties() {
  await db.query("DELETE FROM properties");
}

async function bulkCreateProperties(properties = []) {
  if (!properties.length) return [];
  
  for (const property of properties) {
    await db.query("INSERT INTO properties", [{
      title: property.title,
      description: property.description || null,
      location: property.location,
      price: property.price,
      type: property.type,
      rating: property.rating,
      lat: property.lat,
      lng: property.lng,
      image_url: property.image_url || null,
      owner_id: property.owner_id || null
    }]);
  }
  
  return getProperties({}, { sortBy: "id", sortOrder: "desc", limit: properties.length });
}

async function createProperty(data) {
  const {
    title,
    description,
    location,
    price,
    type,
    rating,
    lat,
    lng,
    image_url,
    owner_id,
  } = data;
  
  const [result] = await db.query("INSERT INTO properties", [{
    title,
    description,
    location,
    price,
    type,
    rating,
    lat,
    lng,
    image_url: image_url || null,
    owner_id
  }]);
  
  return getPropertyById(result.insertId);
}

async function updateProperty(id, data) {
  return getPropertyById(id);
}

async function deleteProperty(id) {
  await db.query("DELETE FROM properties WHERE id = ?", [id]);
}

module.exports = {
  PROPERTY_TYPES,
  getPropertyById,
  getProperties,
  countProperties,
  getDistinctLocations,
  getNearbyProperties,
  getPriceAnalytics,
  getAveragePriceByLocation,
  getPopularLocations,
  resetProperties,
  bulkCreateProperties,
  createProperty,
  updateProperty,
  deleteProperty,
};
