import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axiosClient from "../api/axiosClient";

const PROPERTY_TYPES = ["Apartment", "House", "Villa", "Studio", "Plot", "Commercial"];

const AddPropertyPage = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    location: "",
    price: "",
    type: "Apartment",
    rating: "",
    lat: "",
    lng: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const response = await axiosClient.post("/properties", formData);
      navigate(`/properties/${response.data._id}`);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Failed to create property");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="form-page">
      <div className="form-card">
        <h1>Add New Property</h1>
        <p>Create a listing with accurate details and map coordinates.</p>

        {error && <div className="info-box error-box">{error}</div>}

        <form onSubmit={handleSubmit} className="form-grid-two">
          <div className="full-span">
            <label htmlFor="title">Title</label>
            <input id="title" name="title" value={formData.title} onChange={handleChange} required />
          </div>

          <div className="full-span">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows="4"
            />
          </div>

          <div className="full-span">
            <label htmlFor="location">Location</label>
            <input id="location" name="location" value={formData.location} onChange={handleChange} required />
          </div>

          <div>
            <label htmlFor="price">Price</label>
            <input
              id="price"
              name="price"
              type="number"
              min="0"
              value={formData.price}
              onChange={handleChange}
              required
            />
          </div>

          <div>
            <label htmlFor="type">Property Type</label>
            <select id="type" name="type" value={formData.type} onChange={handleChange} required>
              {PROPERTY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="rating">Rating (0-5)</label>
            <input
              id="rating"
              name="rating"
              type="number"
              min="0"
              max="5"
              step="0.1"
              value={formData.rating}
              onChange={handleChange}
              required
            />
          </div>

          <div>
            <label htmlFor="lat">Latitude</label>
            <input
              id="lat"
              name="lat"
              type="number"
              step="0.000001"
              value={formData.lat}
              onChange={handleChange}
              required
            />
          </div>

          <div>
            <label htmlFor="lng">Longitude</label>
            <input
              id="lng"
              name="lng"
              type="number"
              step="0.000001"
              value={formData.lng}
              onChange={handleChange}
              required
            />
          </div>

          <div className="full-span">
            <button className="btn btn-primary full-width" type="submit" disabled={submitting}>
              {submitting ? "Saving..." : "Create Property"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddPropertyPage;
