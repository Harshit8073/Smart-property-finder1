const fs = require('fs');
const path = require('path');

// JSON-based database for development
const dbFile = path.join(__dirname, '../../data.json');

const defaultData = {
  users: [],
  properties: [],
  favorites: [],
  nextUserId: 1,
  nextPropertyId: 1,
  nextFavoriteId: 1
};

let db = defaultData;

// Load database from file if it exists
if (fs.existsSync(dbFile)) {
  try {
    db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  } catch (e) {
    console.warn('Could not load database file, using defaults');
    db = JSON.parse(JSON.stringify(defaultData));
  }
}

// Save database to file
function saveDB() {
  try {
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
  } catch (e) {
    console.error('Error saving database:', e);
  }
}

// Simple query mock
async function query(sql, params = []) {
  // Handle different query types
  if (sql.includes('SELECT * FROM users WHERE email')) {
    const email = params[0];
    const user = db.users.find(u => u.email === email);
    return [user ? [user] : []];
  }
  
  if (sql.includes('INSERT INTO users')) {
    const [email, password, role, name] = params;
    const user = {
      id: db.nextUserId++,
      email,
      password,
      role,
      name
    };
    db.users.push(user);
    saveDB();
    return [{ insertId: user.id }];
  }
  
  if (sql.includes('SELECT * FROM users WHERE id =')) {
    const id = params[0];
    const user = db.users.find(u => u.id === id);
    return [user ? [user] : []];
  }
  
  if (sql.includes('SELECT * FROM users WHERE id <>')) {
    const excludeId = params[0];
    const users = db.users.filter(u => u.id !== excludeId);
    return [users];
  }
  
  if (sql.includes('SELECT * FROM properties WHERE id =')) {
    const id = params[0];
    const prop = db.properties.find(p => p.id === id);
    return [prop ? [prop] : []];
  }
  
  if (sql.includes('INSERT INTO properties')) {
    const values = params[0];
    const property = {
      id: db.nextPropertyId++,
      ...values,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    db.properties.push(property);
    saveDB();
    return [{ insertId: property.id }];
  }
  
  if (sql.includes('SELECT * FROM properties')) {
    return [db.properties];
  }
  
  if (sql.includes('DELETE FROM properties')) {
    db.properties = [];
    saveDB();
    return [{ affectedRows: 0 }];
  }
  
  if (sql.includes('INSERT INTO favorites')) {
    const [userId, propertyId] = params;
    const favorite = {
      id: db.nextFavoriteId++,
      user_id: userId,
      property_id: propertyId
    };
    
    // Check if already exists
    const exists = db.favorites.find(f => f.user_id === userId && f.property_id === propertyId);
    if (!exists) {
      db.favorites.push(favorite);
      saveDB();
      return [{ insertId: favorite.id }];
    }
    return [{ insertId: -1 }];
  }
  
  if (sql.includes('DELETE FROM favorites')) {
    db.favorites = db.favorites.filter(f => !(f.user_id === params[0] && f.property_id === params[1]));
    saveDB();
    return [{ affectedRows: 1 }];
  }
  
  if (sql.includes('SELECT * FROM favorites')) {
    return [db.favorites];
  }
  
  return [[]];
}

async function getConnection() {
  return { query };
}

module.exports = {
  query,
  getConnection
};
