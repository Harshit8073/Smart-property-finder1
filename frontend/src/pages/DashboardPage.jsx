import { useEffect, useState } from "react";
import axiosClient from "../api/axiosClient";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const PIE_COLORS = ["#0f766e", "#f97316", "#1d4ed8", "#a855f7", "#0891b2", "#16a34a", "#dc2626"];

const DashboardPage = () => {
  const [analytics, setAnalytics] = useState({
    avgPriceByLocation: [],
    popularLocations: [],
    priceDistribution: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchAnalytics = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await axiosClient.get("/analytics");
      setAnalytics(response.data);
    } catch (apiError) {
      setError(apiError.response?.data?.message || "Failed to load dashboard analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (loading) {
    return <div className="page-loading">Loading dashboard...</div>;
  }

  return (
    <div className="stack-lg">
      <div className="section-heading-row">
        <div>
          <h1>Analytics Dashboard</h1>
          <p className="muted-text">Market trends and property insights powered by aggregation analytics.</p>
        </div>
        <button className="btn btn-outline" onClick={fetchAnalytics}>
          Refresh
        </button>
      </div>

      {error && <div className="info-box error-box">{error}</div>}

      <section className="section-block chart-panel">
        <h2>Average Price by Location</h2>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.avgPriceByLocation} margin={{ top: 10, right: 10, left: 10, bottom: 55 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="location" angle={-25} textAnchor="end" interval={0} height={70} />
              <YAxis />
              <Tooltip formatter={(value) => `₹${Number(value).toLocaleString("en-IN")}`} />
              <Legend />
              <Bar dataKey="averagePrice" fill="#0f766e" name="Average Price" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="section-block chart-panel">
        <h2>Most Popular Locations</h2>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={analytics.popularLocations}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={120}
                label
              >
                {analytics.popularLocations.map((entry, index) => (
                  <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="section-block chart-panel">
        <h2>Price Distribution</h2>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={analytics.priceDistribution} margin={{ top: 10, right: 10, left: 10, bottom: 45 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="range" angle={-18} textAnchor="end" interval={0} height={65} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="count" stroke="#f97316" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
};

export default DashboardPage;
