import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

const defaultCenter = {
  lat: 20.5937,
  lng: 78.9629,
};

// Fix default marker icon paths in Vite/React build.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const ChangeMapView = ({ center }) => {
  const map = useMap();

  useEffect(() => {
    if (!center) return;
    map.setView([center.lat, center.lng], map.getZoom());
  }, [center, map]);

  return null;
};

const PropertyMap = ({ properties = [], center }) => {
  const [userLocation, setUserLocation] = useState(null);

  const mapCenter = useMemo(() => {
    if (center) return center;
    if (userLocation) return userLocation;
    if (properties.length > 0) {
      return { lat: Number(properties[0].lat), lng: Number(properties[0].lng) };
    }
    return defaultCenter;
  }, [center, userLocation, properties]);

  useEffect(() => {
    if (center || !navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      () => {
        setUserLocation(null);
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  }, [center]);

  return (
    <MapContainer
      className="leaflet-map"
      center={[mapCenter.lat, mapCenter.lng]}
      zoom={10}
      scrollWheelZoom
      style={{ width: "100%", height: "420px" }}
    >
      <ChangeMapView center={mapCenter} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {properties.map((property) => (
        <Marker
          key={property._id}
          position={[Number(property.lat), Number(property.lng)]}
        >
          <Popup>
            <div className="map-info-window">
              <h4>{property.title}</h4>
              <p>{property.location}</p>
              <p>₹{Number(property.price).toLocaleString("en-IN")}</p>
              <p>⭐ {property.rating}</p>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
};

export default PropertyMap;
