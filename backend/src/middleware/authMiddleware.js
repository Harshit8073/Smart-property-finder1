const jwt = require("jsonwebtoken");
const User = require("../models/User");

const attachUserFromToken = async (token) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(decoded.id).select("-password");
  if (!user) {
    return null;
  }

  // Backward compatibility for older user records without role.
  if (!user.role) {
    user.role = "User";
  }

  return user;
};

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Unauthorized: token missing" });
    }

    const token = authHeader.split(" ")[1];
    const user = await attachUserFromToken(token);
    if (!user) {
      return res.status(401).json({ message: "Unauthorized: user not found" });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Unauthorized: invalid token" });
  }
};

const optionalProtect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next();
    }

    const token = authHeader.split(" ")[1];
    const user = await attachUserFromToken(token);
    if (user) {
      req.user = user;
    }
    return next();
  } catch (error) {
    // Optional auth should not block public access if token is invalid.
    return next();
  }
};

module.exports = {
  protect,
  optionalProtect,
};
