const bcrypt = require("bcryptjs");
const db = require("../config/db");

const USER_ROLES = ["Admin", "User"];

async function findUserByEmail(email) {
  const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [email]);
  return rows[0] || null;
}

async function createUser({ email, password, role, name }) {
  const [result] = await db.query(
    "INSERT INTO users (email, password, role, name) VALUES (?, ?, ?, ?)",
    [email, password, role, name || null]
  );
  const [rows] = await db.query("SELECT * FROM users WHERE id = ?", [result.insertId]);
  return rows[0];
}

async function findUserById(id) {
  const [rows] = await db.query("SELECT * FROM users WHERE id = ?", [id]);
  return rows[0] || null;
}

async function getUsersExcluding(userId) {
  const [rows] = await db.query("SELECT * FROM users WHERE id <> ?", [userId]);
  return rows;
}

async function comparePassword(candidatePassword, hash) {
  return bcrypt.compare(candidatePassword, hash);
}

module.exports = {
  USER_ROLES,
  findUserByEmail,
  createUser,
  findUserById,
  getUsersExcluding,
  comparePassword,
};
