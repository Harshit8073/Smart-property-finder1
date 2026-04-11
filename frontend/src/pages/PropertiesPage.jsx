import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axiosClient from "../api/axiosClient";
import PropertyCard from "../components/PropertyCard";
import PropertyFilters from "../components/PropertyFilters";
import PropertyMap from "../components/PropertyMap";
import { useAuth } from "../context/AuthContext";

const initialFilters = {
  location: "",
  minPrice: "",
  maxPrice: "",
  type: "",
  minRating: "",
};

const PropertiesPage = () => {
  const { token, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [filters, setFilters] = useState(initialFilters);
  const [properties, setProperties] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [mapCenter, setMapCenter] = useState(null);
  const [favorites, setFavorites] = useState([]);

  const favoriteIds = useMemo(() => {
    return new Set(favorites.map((property) => String(property._id || property)));
  }, [favorites]);

  const fetchFavorites = async () => {
    if (!token) {
      setFavorites([]);
      return;
    }

    try {
      const response = await axiosClient.get("/properties/favorites");
      setFavorites(response.data || []);
    } catch {
      setFavorites([]);
    }
  };

  const fetchProperties = async (activeFilters = filters) => {
    setLoading(true);
    setError("");

    try {
      const params = {
        ...activeFilters,
        sortBy: "createdAt",
        sortOrder: "desc",
        limit: 24,
      };

      Object.keys(params).forEach((key) => {
        if (!params[key]) delete params[key];
      });

      const response = await axiosClient.get("/properties", { params });
      setProperties(response.data.data || []);
      setPagination(response.data.pagination || null);

      if ((response.data.data || []).length > 0) {
        setMapCenter({
          lat: Number(response.data.data[0].lat),
          lng: Number(response.data.data[0].lng),
        });
      }
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Failed to load properties");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties();
    fetchFavorites();
  }, []);

  useEffect(() => {
    fetchFavorites();
  }, [token]);

  useEffect(() => {
    if (!filters.location.trim()) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const response = await axiosClient.get("/properties/autocomplete", {
          params: { q: filters.location },
        });
        setSuggestions(response.data || []);
      } catch {
        setSuggestions([]);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [filters.location]);

  const handleFilterChange = (event) => {
    const { name, value } = event.target;
    setFilters((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleApplyFilters = async (event) => {
    event.preventDefault();
    await fetchProperties(filters);
  };

  const handleResetFilters = async () => {
    setFilters(initialFilters);
    setSuggestions([]);
    await fetchProperties(initialFilters);
  };

  const handleSelectSuggestion = (value) => {
    const nextFilters = {
      ...filters,
      location: value,
    };
    setFilters(nextFilters);
    setSuggestions([]);
    fetchProperties(nextFilters);
  };

  const handleNearbySearch = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser");
      return;
    }

    setLoading(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;

          const response = await axiosClient.get("/properties/nearby", {
            params: { lat, lng, radiusKm: 20 },
          });

          setProperties(response.data || []);
          setPagination(null);
          setMapCenter({ lat, lng });
        } catch (apiError) {
          setError(apiError.response?.data?.message || "Failed to load nearby properties");
        } finally {
          setLoading(false);
        }
      },
      () => {
        setLoading(false);
        setError("Unable to fetch your location");
      }
    );
  };

  const handleToggleFavorite = async (propertyId) => {
    if (!token) {
      navigate("/login", { state: { from: { pathname: "/properties" } } });
      return;
    }

    try {
      await axiosClient.post(`/properties/${propertyId}/favorite`);
      await fetchFavorites();
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to update favorites");
    }
  };

  const handleDeleteProperty = async (propertyId) => {
    const confirmed = window.confirm("Are you sure you want to delete this property?");
    if (!confirmed) return;

    try {
      await axiosClient.delete(`/properties/${propertyId}`);
      await fetchProperties();
      await fetchFavorites();
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to delete property");
    }
  };

  return (
    <div className="stack-lg">
      <div className="section-heading-row">
        <div>
          <h1>Property Listings</h1>
          <p className="muted-text">Search, filter, and discover your next property.</p>
        </div>
        <div className="inline-actions">
          <button className="btn btn-outline" onClick={handleNearbySearch}>
            Find Nearby (20km)
          </button>
          {isAdmin && (
            <Link className="btn btn-primary" to="/add-property">
              Add Property
            </Link>
          )}
        </div>
      </div>

      <PropertyFilters
        filters={filters}
        onChange={handleFilterChange}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        suggestions={suggestions}
        onSelectSuggestion={handleSelectSuggestion}
        loading={loading}
      />

      {error && <div className="info-box error-box">{error}</div>}

      <section className="section-block">
        <h2>Map View</h2>
        <PropertyMap properties={properties} center={mapCenter} />
      </section>

      <section className="section-block">
        <div className="section-heading-row">
          <h2>Results {pagination ? `(${pagination.total})` : ""}</h2>
          {loading && <span className="muted-text">Loading...</span>}
        </div>

        {!loading && properties.length === 0 ? (
          <div className="info-box">No properties found for selected filters.</div>
        ) : (
          <div className="card-grid">
            {properties.map((property) => {
              return (
                <PropertyCard
                  key={property._id}
                  property={property}
                  isFavorite={favoriteIds.has(String(property._id))}
                  onToggleFavorite={handleToggleFavorite}
                  onDelete={isAdmin ? handleDeleteProperty : null}
                  canEdit={isAdmin}
                  showOwner
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default PropertiesPage;
