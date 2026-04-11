import { useEffect, useState } from "react";
import axiosClient from "../api/axiosClient";
import PropertyCard from "../components/PropertyCard";

const FavoritesPage = () => {
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchFavorites = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await axiosClient.get("/properties/favorites");
      setFavorites(response.data || []);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to load favorite properties");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFavorites();
  }, []);

  const handleToggleFavorite = async (propertyId) => {
    try {
      await axiosClient.post(`/properties/${propertyId}/favorite`);
      setFavorites((prev) => prev.filter((property) => String(property._id) !== String(propertyId)));
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to update favorites");
    }
  };

  return (
    <div className="stack-lg">
      <div className="section-heading-row">
        <div>
          <h1>Saved Favorites</h1>
          <p className="muted-text">Quickly revisit your preferred properties.</p>
        </div>
      </div>

      {error && <div className="info-box error-box">{error}</div>}

      {loading ? (
        <div className="info-box">Loading favorites...</div>
      ) : favorites.length === 0 ? (
        <div className="info-box">No favorite properties yet. Start saving from the listings page.</div>
      ) : (
        <div className="card-grid">
          {favorites.map((property) => (
            <PropertyCard
              key={property._id}
              property={property}
              isFavorite
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default FavoritesPage;
