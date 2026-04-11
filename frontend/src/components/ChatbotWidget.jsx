import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../api/axiosClient";

const ChatbotWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi, I am your Property Assistant. Ask me things like 'cheap flats in Delhi' or 'best villas under 50 lakh'.",
      properties: [],
      mode: "rule-based",
    },
  ]);

  const canSend = useMemo(() => query.trim().length > 0 && !loading, [query, loading]);

  const askAssistant = async (event) => {
    event.preventDefault();
    const trimmedQuery = query.trim();
    if (!trimmedQuery || loading) return;

    const userMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: trimmedQuery,
      properties: [],
      mode: null,
    };

    setMessages((prev) => [...prev, userMessage]);
    setQuery("");
    setLoading(true);

    try {
      const response = await axiosClient.post("/chatbot", {
        query: trimmedQuery,
        limit: 6,
      });

      const assistantMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        text: response.data.message?.text || "Here are matching properties.",
        properties: response.data.properties || [],
        mode: response.data.message?.mode || "rule-based",
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (apiError) {
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-error-${Date.now()}`,
          role: "assistant",
          text: apiError.response?.data?.message || "I could not process that request right now.",
          properties: [],
          mode: null,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chatbot-root">
      {isOpen && (
        <section className="chatbot-window">
          <header className="chatbot-header">
            <div>
              <h3>Ask Property Assistant</h3>
              <p>Natural language property search</p>
            </div>
            <button className="btn btn-outline chatbot-close" onClick={() => setIsOpen(false)}>
              Close
            </button>
          </header>

          <div className="chatbot-messages">
            {messages.map((message) => (
              <article
                key={message.id}
                className={`chat-message ${message.role === "user" ? "chat-message-user" : "chat-message-assistant"}`}
              >
                <p>{message.text}</p>

                {message.mode && message.role === "assistant" && (
                  <p className="chat-meta">Parser: {message.mode}</p>
                )}

                {message.properties.length > 0 && (
                  <div className="chat-property-list">
                    {message.properties.map((property) => (
                      <Link key={property._id} to={`/properties/${property._id}`} onClick={() => setIsOpen(false)}>
                        {property.title} • ₹{Number(property.price).toLocaleString("en-IN")}
                      </Link>
                    ))}
                  </div>
                )}
              </article>
            ))}
            {loading && <div className="chatbot-loading">Assistant is thinking...</div>}
          </div>

          <form className="chatbot-input" onSubmit={askAssistant}>
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try: 2 BHK in Mumbai under 1 crore"
            />
            <button className="btn btn-primary" type="submit" disabled={!canSend}>
              Send
            </button>
          </form>
        </section>
      )}

      <button className="chatbot-toggle btn btn-secondary" onClick={() => setIsOpen((prev) => !prev)}>
        Ask Property Assistant
      </button>
    </div>
  );
};

export default ChatbotWidget;
