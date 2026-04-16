import { Link } from "react-router-dom";

const formatPrice = (price) =>
  Number(price).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });

const PropertyCard = ({
  property,
  isFavorite = false,
  onToggleFavorite,
  onDelete,
  canEdit = false,
  showOwner = false,
}) => {
  return (
    <article className="property-card">
      <div className="property-card-top">
        <span className="property-type">{property.type}</span>
        <span className="property-rating">Rating: {property.rating}</span>
      </div>

      <h3 className="property-title">{property.title}</h3>
      <p className="property-location">Location: {property.location}</p>
      <p className="property-price">{formatPrice(property.price)}</p>
      <p className="property-description">{property.description || "No description provided."}</p>

      {showOwner && property.createdBy?.email && (
        <p className="property-owner">Posted by: {property.createdBy.email}</p>
      )}

      <div className="property-actions">
        <Link className="btn btn-secondary" to={`/properties/${property.id}`}>
          View Details
        </Link>

        {onToggleFavorite && (
          <button className="btn btn-outline" onClick={() => onToggleFavorite(property.id)}>
            {isFavorite ? "Remove Favorite" : "Save Favorite"}
          </button>
        )}

        {canEdit && (
          <>
            <Link className="btn btn-outline" to={`/edit-property/${property.id}`}>
              Edit
            </Link>
            {onDelete && (
              <button className="btn btn-danger" onClick={() => onDelete(property.id)}>
                Delete
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
};

export default PropertyCard;
