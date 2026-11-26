import { useCallback, useEffect, useState } from "react";
import "./App.css";

const API_BASE = "http://127.0.0.1:5000";

function MyUploads({ user, onBack }) {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchMyUploads = useCallback(async (signal) => {
    if (!user?.id) {
      setResources([]);
      setError("Please log in to view your uploads.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_BASE}/my-resources/${encodeURIComponent(user.id)}`,
        { signal }
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.message || "Could not load your uploads.");
      }

      if (!Array.isArray(data)) {
        throw new Error("The server returned an invalid uploads response.");
      }

      // Newest resources appear first. The backend also sorts by date,
      // but sorting here keeps the display consistent if that changes.
      const sorted = [...data].sort((a, b) => {
        const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return dateB - dateA;
      });

      setResources(sorted);
    } catch (err) {
      if (err.name === "AbortError") return;
      console.error("Fetch My Uploads Error:", err);
      setResources([]);
      setError(
        err.message ||
          "Unable to connect to the backend. Please make sure Flask is running."
      );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    const controller = new AbortController();
    fetchMyUploads(controller.signal);
    return () => controller.abort();
  }, [fetchMyUploads, refreshKey]);

  const handleDelete = async (resource) => {
    if (!resource?.id) {
      setError("This resource does not have a valid ID.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete “${resource.title || "this resource"}”?\n\nThis action cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(resource.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_BASE}/delete-resource/${encodeURIComponent(resource.id)}`,
        { method: "DELETE" }
      );
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.message || "Could not delete this resource.");
      }

      setResources((current) =>
        current.filter((item) => String(item.id) !== String(resource.id))
      );
      setSuccess("Resource deleted successfully.");
    } catch (err) {
      console.error("Delete Resource Error:", err);
      setError(
        err.message ||
          "Unable to connect to the backend. Please make sure Flask is running."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleViewPDF = (fileName) => {
    if (!fileName) {
      setError("The PDF filename is missing for this resource.");
      return;
    }

    const pdfURL = `${API_BASE}/uploads/${encodeURIComponent(fileName)}`;
    window.open(pdfURL, "_blank", "noopener,noreferrer");
  };

  const formatDate = (value) => {
    if (!value) return "Not available";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Not available";
    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="dashboard-page">
      <nav className="navbar">
        <div className="logo">
          <span>UniShare</span> 🎓
        </div>
        <button className="nav-back-btn" onClick={onBack} type="button">
          ← Dashboard
        </button>
      </nav>

      <main className="resources-page">
        <div className="resources-header">
          <div>
            <h1>📤 My Uploads</h1>
            <p>
              Resources shared by <strong>{user?.name || "You"}</strong>
            </p>
            {!loading && !error && (
              <p aria-live="polite">
                {resources.length} {resources.length === 1 ? "resource" : "resources"} uploaded
              </p>
            )}
          </div>

          <div className="resource-actions">
            <button
              className="back-btn"
              type="button"
              onClick={() => setRefreshKey((value) => value + 1)}
              disabled={loading}
            >
              {loading ? "Refreshing..." : "↻ Refresh"}
            </button>
            <button className="back-btn" onClick={onBack} type="button">
              ← Back to Dashboard
            </button>
          </div>
        </div>

        {error && (
          <div className="resource-message" role="alert">
            {error}
            <button
              type="button"
              className="back-btn"
              onClick={() => setRefreshKey((value) => value + 1)}
            >
              Try Again
            </button>
          </div>
        )}

        {success && (
          <div className="resource-message" role="status">
            {success}
          </div>
        )}

        {loading && (
          <div className="empty-resources" role="status">
            <div className="loading-spinner" />
            <p>Loading your uploads...</p>
          </div>
        )}

        {!loading && !error && resources.length === 0 && (
          <div className="empty-resources">
            <div className="empty-icon">📭</div>
            <h2>No uploads yet</h2>
            <p>You haven't shared any study resources yet.</p>
            <button className="primary-btn" onClick={onBack} type="button">
              Go to Dashboard
            </button>
          </div>
        )}

        {!loading && resources.length > 0 && (
          <div className="resources-grid">
            {resources.map((resource) => (
              <article className="resource-card" key={resource.id}>
                <div className="resource-card-top">
                  <div className="resource-icon" aria-hidden="true">
                    📄
                  </div>
                  <span className="resource-category">
                    {resource.category || "Uncategorized"}
                  </span>
                </div>

                <h2>{resource.title || "Untitled resource"}</h2>

                <div className="resource-details">
                  <p>
                    <strong>Subject:</strong> {resource.subject || "Not specified"}
                  </p>
                  <p>
                    <strong>Semester:</strong> {resource.semester || "Not specified"}
                  </p>
                  <p>
                    <strong>Uploaded by:</strong> You
                  </p>
                  <p>
                    <strong>Date:</strong> {formatDate(resource.created_at)}
                  </p>
                </div>

                <div className="resource-actions">
                  <button
                    className="view-resource-btn"
                    type="button"
                    onClick={() => handleViewPDF(resource.file_name)}
                    disabled={!resource.file_name}
                  >
                    📖 View PDF
                  </button>
                  <button
                    className="delete-resource-btn"
                    type="button"
                    onClick={() => handleDelete(resource)}
                    disabled={deletingId !== null}
                  >
                    {String(deletingId) === String(resource.id)
                      ? "Deleting..."
                      : "🗑️ Delete"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default MyUploads;
