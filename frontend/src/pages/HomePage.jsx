import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axiosClient from "../api/axiosClient";
import PropertyCard from "../components/PropertyCard";
import PropertyMap from "../components/PropertyMap";
import { useAuth } from "../context/AuthContext";

const HomePage = () => {
  const { isAdmin } = useAuth();
  const [recommended, setRecommended] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [preferredLocation, setPreferredLocation] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const fetchHomeData = async () => {
    setLoading(true);
    setError("");

    try {
      const [recommendationResponse, featuredResponse] = await Promise.all([
        axiosClient.get("/properties/recommend-advanced"),
        axiosClient.get("/properties", { params: { limit: 6, sortBy: "created_at", sortOrder: "desc" } }),
      ]);

      setRecommended(recommendationResponse.data.data || []);
      setFeatured(featuredResponse.data.data || []);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Failed to load homepage data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHomeData();
  }, []);

  const fetchLocationRecommendations = async (event) => {
    event.preventDefault();
    setError("");

    try {
      const response = await axiosClient.get("/properties/recommend-advanced", {
        params: {
          preferredLocation: preferredLocation || undefined,
        },
      });
      setRecommended(response.data.data || []);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Unable to fetch recommendations");
    }
  };

  return (
    <div className="stack-lg">
      <section className="hero">
        <div className="hero-content">
          <p className="hero-tag">AI-Powered Property Discovery</p>
          <h1>Find The Right Property Faster</h1>
          <p>
            Search smartly, compare confidently, and discover nearby opportunities with map intelligence,
            filters, and personalized recommendations.
          </p>

          <div className="hero-actions">
            <Link className="btn btn-primary" to="/properties">
              Explore Properties
            </Link>
            {isAdmin && (
              <button className="btn btn-outline" onClick={() => navigate("/add-property")}>
                List Your Property
              </button>
            )}
          </div>
        </div>

        <div className="hero-panel">
          <h3>Get AI Recommendations</h3>
          <form onSubmit={fetchLocationRecommendations} className="inline-form">
            <input
              type="text"
              placeholder="Preferred location (optional)"
              value={preferredLocation}
              onChange={(event) => setPreferredLocation(event.target.value)}
            />
            <button className="btn btn-secondary" type="submit">
              Recommend
            </button>
          </form>
          <p className="small-text">Uses hybrid content-based and user preference recommendation logic</p>
        </div>
      </section>

      {error && <div className="info-box error-box">{error}</div>}

      <section className="section-block">
        <div className="section-heading-row">
          <h2>Top 5 Recommended Properties</h2>
          <Link to="/properties">View All</Link>
        </div>

        {loading ? (
          <div className="info-box">Loading recommendations...</div>
        ) : (
          <div className="card-grid">
            {recommended.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )}
      </section>

      <section className="section-block">
        <h2>Latest Listings on Map</h2>
        <PropertyMap properties={featured} />
      </section>
    </div>
  );
};

export default HomePage;
