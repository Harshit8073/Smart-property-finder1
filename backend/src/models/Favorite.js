const db = require("../config/db");

async function addFavorite(userId, propertyId) {
  await db.query("INSERT INTO favorites", [userId, propertyId]);
}

async function removeFavorite(userId, propertyId) {
  await db.query("DELETE FROM favorites WHERE user_id = ? AND property_id = ?", [userId, propertyId]);
}

async function getFavoritesByUser(userId) {
  const [favorites] = await db.query("SELECT * FROM favorites");
  const [properties] = await db.query("SELECT * FROM properties");
  
  const userFavorites = favorites.filter(f => f.user_id === userId);
  return userFavorites
    .map(f => properties.find(p => p.id === f.property_id))
    .filter(p => p)
    .reverse();
}

async function isFavorite(userId, propertyId) {
  const [favorites] = await db.query("SELECT * FROM favorites");
  return favorites.some(f => f.user_id === userId && f.property_id === propertyId);
}

async function getFavoritePropertyIdsByUser(userId) {
  const [favorites] = await db.query("SELECT * FROM favorites");
  return favorites
    .filter(f => f.user_id === userId)
    .map(f => f.property_id)
    .reverse();
}

async function getAllFavoriteMappings() {
  const [favorites] = await db.query("SELECT * FROM favorites");
  return favorites.sort((a, b) => a.user_id - b.user_id);
}

module.exports = {
  addFavorite,
  removeFavorite,
  getFavoritesByUser,
  isFavorite,
  getFavoritePropertyIdsByUser,
  getAllFavoriteMappings,
};
