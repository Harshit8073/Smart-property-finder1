const mongoose = require("mongoose");

const PROPERTY_TYPES = ["Apartment", "House", "Villa", "Studio", "Plot", "Commercial"];

const propertySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    type: {
      type: String,
      required: true,
      enum: PROPERTY_TYPES,
    },
    rating: {
      type: Number,
      required: true,
      min: 0,
      max: 5,
    },
    lat: {
      type: Number,
      required: true,
      min: -90,
      max: 90,
    },
    lng: {
      type: Number,
      required: true,
      min: -180,
      max: 180,
    },
    geoLocation: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        required: true,
        default: [0, 0],
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

propertySchema.index({ geoLocation: "2dsphere" });
propertySchema.index({ location: 1, type: 1, price: 1, rating: -1 });

// Keep GeoJSON coordinates in sync so nearby search is fast and accurate.
propertySchema.pre("validate", function setGeoCoordinates(next) {
  if (typeof this.lat === "number" && typeof this.lng === "number") {
    this.geoLocation = {
      type: "Point",
      coordinates: [this.lng, this.lat],
    };
  }
  next();
});

module.exports = mongoose.model("Property", propertySchema);
module.exports.PROPERTY_TYPES = PROPERTY_TYPES;
