# Smart Property Finder

Smart Property Finder is a full-stack web application for searching, analyzing, and managing real estate listings.

## Tech Stack

- Frontend: React + Vite + Axios + React Router + Recharts + Leaflet (OpenStreetMap)
- Backend: Node.js + Express.js + MongoDB (Mongoose)
- Authentication: JWT + bcrypt
- AI Assistant: Rule-based NLP + optional OpenAI query parsing
- Recommendations: Hybrid content-based + user-preference simulation

## Core Features

- User registration/login with JWT
- Role-based access (`Admin`, `User`)
- Property search, filters, nearby search, map view
- Favorites/wishlist
- Analytics dashboard with charts
- Ask Property Assistant chatbot
- Advanced recommendations endpoint

## Folder Structure

```text
smart-property-finder/
├── backend/
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── data/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       ├── scripts/
│       └── utils/
└── frontend/
    └── src/
        ├── api/
        ├── components/
        ├── context/
        └── pages/
```

## Setup

1. Install dependencies:

```bash
npm install
npm run install:all
```

2. Configure backend env:

```bash
cp backend/.env.example backend/.env
```

3. Configure frontend env:

```bash
cp frontend/.env.example frontend/.env
```

4. Seed sample data:

```bash
npm run seed
```

5. Start both frontend and backend:

```bash
npm run dev
```

## Demo Accounts

Created by seed script:

- Admin: `demo@smartfinder.com` / `Password@123`
- User: `user@smartfinder.com` / `Password@123`

## API Endpoints

### Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Properties

- `GET /api/properties`
- `GET /api/properties/:id`
- `POST /api/properties` (Admin only)
- `PUT /api/properties/:id` (Admin only)
- `DELETE /api/properties/:id` (Admin only)
- `GET /api/properties/autocomplete?q=`
- `GET /api/properties/nearby?lat=&lng=&radiusKm=`
- `GET /api/properties/recommendations`
- `GET /api/properties/recommend-advanced`
- `GET /api/properties/favorites`
- `POST /api/properties/:id/favorite`

### AI Assistant

- `POST /api/chatbot`

Example body:

```json
{
  "query": "Best villas under 50 lakh",
  "limit": 6
}
```

### Analytics

- `GET /api/analytics`

## Optional OpenAI Integration

In `backend/.env`, set:

```env
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4.1-mini
```

If `OPENAI_API_KEY` is empty, chatbot uses rule-based NLP only.
