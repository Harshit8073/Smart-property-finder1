const PROPERTY_TYPES = ["", "Apartment", "House", "Villa", "Studio", "Plot", "Commercial"];

const PropertyFilters = ({
  filters,
  onChange,
  onApply,
  onReset,
  suggestions,
  onSelectSuggestion,
  loading,
}) => {
  return (
    <form className="filters-panel" onSubmit={onApply}>
      <div className="form-grid">
        <div className="field-wrapper">
          <label htmlFor="location">Location</label>
          <input
            id="location"
            name="location"
            value={filters.location}
            onChange={onChange}
            placeholder="Search by location"
            autoComplete="off"
          />
          {suggestions.length > 0 && (
            <ul className="autocomplete-list">
              {suggestions.map((item) => (
                <li key={item}>
                  <button type="button" onClick={() => onSelectSuggestion(item)}>
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <label htmlFor="minPrice">Min Price</label>
          <input
            id="minPrice"
            type="number"
            name="minPrice"
            value={filters.minPrice}
            onChange={onChange}
            placeholder="50000"
            min="0"
          />
        </div>

        <div>
          <label htmlFor="maxPrice">Max Price</label>
          <input
            id="maxPrice"
            type="number"
            name="maxPrice"
            value={filters.maxPrice}
            onChange={onChange}
            placeholder="200000"
            min="0"
          />
        </div>

        <div>
          <label htmlFor="type">Property Type</label>
          <select id="type" name="type" value={filters.type} onChange={onChange}>
            {PROPERTY_TYPES.map((item) => (
              <option key={item || "all"} value={item}>
                {item || "All"}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="minRating">Minimum Rating</label>
          <select id="minRating" name="minRating" value={filters.minRating} onChange={onChange}>
            <option value="">All</option>
            <option value="1">1+</option>
            <option value="2">2+</option>
            <option value="3">3+</option>
            <option value="4">4+</option>
            <option value="4.5">4.5+</option>
          </select>
        </div>
      </div>

      <div className="filter-actions">
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? "Applying..." : "Apply Filters"}
        </button>
        <button className="btn btn-outline" type="button" onClick={onReset}>
          Reset
        </button>
      </div>
    </form>
  );
};

export default PropertyFilters;
