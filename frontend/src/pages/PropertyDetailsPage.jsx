import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axiosClient from "../api/axiosClient";
import PropertyMap from "../components/PropertyMap";
import { useAuth } from "../context/AuthContext";

const formatPrice = (price) =>
  Number(price).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });

const PropertyDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, isAdmin } = useAuth();

  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);

  const fetchProperty = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await axiosClient.get(`/properties/${id}`);
      setProperty(response.data);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Failed to load property details");
    } finally {
      setLoading(false);
    }
  };

  const fetchFavoriteState = async () => {
    if (!token) {
      setIsFavorite(false);
      return;
    }

    try {
      const response = await axiosClient.get("/properties/favorites");
      const isSaved = response.data.some((item) => String(item._id) === String(id));
      setIsFavorite(isSaved);
    } catch {
      setIsFavorite(false);
    }
  };

  useEffect(() => {
    fetchProperty();
  }, [id]);

  useEffect(() => {
    fetchFavoriteState();
  }, [id, token]);

  const handleToggleFavorite = async () => {
    if (!token) {
      navigate("/login", { state: { from: { pathname: `/properties/${id}` } } });
      return;
    }

    try {
      await axiosClient.post(`/properties/${id}/favorite`);
      setIsFavorite((prev) => !prev);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to update favorite");
    }
  };

  const handleDeleteProperty = async () => {
    const confirmed = window.confirm("Delete this property permanently?");
    if (!confirmed) return;

    try {
      await axiosClient.delete(`/properties/${id}`);
      navigate("/properties");
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to delete property");
    }
  };

  if (loading) {
    return <div className="page-loading">Loading property details...</div>;
  }

  if (error && !property) {
    return <div className="info-box error-box">{error}</div>;
  }

  if (!property) {
    return <div className="info-box">Property not found</div>;
  }

  const canEdit = token && isAdmin;

  return (
    <div className="stack-lg">
      <div className="section-heading-row">
        <div>
          <h1>{property.title}</h1>
          <p className="muted-text">{property.location}</p>
        </div>

        <div className="inline-actions">
          <button className="btn btn-outline" onClick={handleToggleFavorite}>
            {isFavorite ? "Remove Favorite" : "Save Favorite"}
          </button>
          {canEdit && (
            <>
              <Link className="btn btn-secondary" to={`/edit-property/${property._id}`}>
                Edit
              </Link>
              <button className="btn btn-danger" onClick={handleDeleteProperty}>
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {error && <div className="info-box error-box">{error}</div>}

      <section className="property-details-grid">
        <article className="details-card">
          <h3>Overview</h3>
          <p>{property.description || "No description provided."}</p>

          <div className="details-list">
            <div>
              <strong>Price:</strong> {formatPrice(property.price)}
            </div>
            <div>
              <strong>Type:</strong> {property.type}
            </div>
            <div>
              <strong>Rating:</strong> ⭐ {property.rating}
            </div>
            <div>
              <strong>Coordinates:</strong> {property.lat}, {property.lng}
            </div>
            {property.createdBy?.email && (
              <div>
                <strong>Posted by:</strong> {property.createdBy.email}
              </div>
            )}
          </div>
        </article>

        <article className="details-card">
          <h3>Location on Map</h3>
          <PropertyMap
            properties={[property]}
            center={{ lat: Number(property.lat), lng: Number(property.lng) }}
          />
        </article>
      </section>
    </div>
  );
};

export default PropertyDetailsPage;
