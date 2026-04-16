const path = require("path");
const bcrypt = require("bcryptjs");

require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const connectDB = require("../config/db");
const User = require("../models/User");
const Property = require("../models/Property");
const dummyProperties = require("../data/dummyProperties");

const seedDatabase = async () => {
  try {
    await connectDB.getConnection();

    await Property.resetProperties();

    let adminUser = await User.findUserByEmail("demo@smartfinder.com");
    let standardUser = await User.findUserByEmail("user@smartfinder.com");

    if (!adminUser) {
      adminUser = await User.createUser({
        email: "demo@smartfinder.com",
        password: await bcrypt.hash("Password@123", 12),
        role: "Admin",
      });
      console.log("Demo admin created: demo@smartfinder.com / Password@123");
    } else if (adminUser.role !== "Admin") {
      console.log("Existing demo admin found without Admin role. Update the DB record manually if needed.");
    }

    if (!standardUser) {
      standardUser = await User.createUser({
        email: "user@smartfinder.com",
        password: await bcrypt.hash("Password@123", 12),
        role: "User",
      });
      console.log("Demo user created: user@smartfinder.com / Password@123");
    } else if (!standardUser.role) {
      console.log("Existing demo user found without a role. Update the DB record manually if needed.");
    }

    const propertiesToInsert = dummyProperties.map((property) => ({
      ...property,
      owner_id: adminUser.id,
    }));

    await Property.bulkCreateProperties(propertiesToInsert);

    console.log(`Inserted ${propertiesToInsert.length} properties`);
    process.exit(0);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exit(1);
  }
};

seedDatabase();
