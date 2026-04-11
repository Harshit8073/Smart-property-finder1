const path = require("path");
const bcrypt = require("bcryptjs");

require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const connectDB = require("../config/db");
const User = require("../models/User");
const Property = require("../models/Property");
const dummyProperties = require("../data/dummyProperties");

const seedDatabase = async () => {
  try {
    await connectDB();

    await Property.deleteMany({});

    let adminUser = await User.findOne({ email: "demo@smartfinder.com" });
    let standardUser = await User.findOne({ email: "user@smartfinder.com" });

    if (!adminUser) {
      adminUser = await User.create({
        email: "demo@smartfinder.com",
        password: await bcrypt.hash("Password@123", 12),
        role: "Admin",
      });
      console.log("Demo admin created: demo@smartfinder.com / Password@123");
    } else if (adminUser.role !== "Admin") {
      adminUser.role = "Admin";
      await adminUser.save();
    }

    if (!standardUser) {
      standardUser = await User.create({
        email: "user@smartfinder.com",
        password: await bcrypt.hash("Password@123", 12),
        role: "User",
      });
      console.log("Demo user created: user@smartfinder.com / Password@123");
    } else if (!standardUser.role) {
      standardUser.role = "User";
      await standardUser.save();
    }

    const propertiesToInsert = dummyProperties.map((property) => ({
      ...property,
      geoLocation: {
        type: "Point",
        coordinates: [property.lng, property.lat],
      },
      createdBy: adminUser._id,
    }));

    await Property.insertMany(propertiesToInsert);

    console.log(`Inserted ${propertiesToInsert.length} properties`);
    process.exit(0);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exit(1);
  }
};

seedDatabase();
