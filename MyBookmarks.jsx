import { useCallback, useEffect, useState } from "react";

const API_URL = "http://127.0.0.1:5000";

function MyBookmarks({ user, onBack }) {
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [removingId, setRemovingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const userId = user?.id;

  const fetchBookmarks = useCallback(async (signal) => {
    if (!userId) {
      setBookmarks([]);
      setError("Please log in to view your bookmarks.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`${API_URL}/bookmarks/${userId}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal,
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.message || "Could not load your bookmarks.");
      }

      if (!Array.isArray(data)) {
        throw new Error("The server returned an unexpected bookmarks response.");
      }

      setBookmarks(data);
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(
          err.message ||
            "Could not load your bookmarks. Please check that the backend server is running."
        );
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    const controller = new AbortController();
    fetchBookmarks(controller.signal);

    return () => controller.abort();
  }, [fetchBookmarks, refreshKey]);

  const refreshBookmarks = () => {
    setRefreshKey((current) => current + 1);
  };

  const removeBookmark = async (resourceId) => {
    if (!userId || removingId !== null) return;

    const confirmed = window.confirm(
      "Remove this resource from your bookmarks? The original resource will not be deleted."
    );
    if (!confirmed) return;

    setRemovingId(resourceId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_URL}/bookmarks/${userId}/${resourceId}`,
        { method: "DELETE", headers: { Accept: "application/json" } }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.message || "Could not remove this bookmark.");
      }

      setBookmarks((current) =>
        current.filter((resource) => Number(resource.id) !== Number(resourceId))
      );
      setNotice("Bookmark removed successfully.");
    } catch (err) {
      setError(err.message || "Could not remove this bookmark. Please try again.");
    } finally {
      setRemovingId(null);
    }
  };

  const getPdfUrl = (fileName) =>
    `${API_URL}/uploads/${encodeURIComponent(fileName || "")}`;

  return (
    <div className="resources-page">
      <button className="back-btn" onClick={onBack} type="button">
        ← Back to Dashboard
      </button>

      <div className="resources-header">
        <h1>🔖 My Bookmarks</h1>
        <p>Your saved study materials, all in one place.</p>
      </div>

      <div className="resources-message" aria-live="polite">
        {loading && <p>Loading your bookmarks...</p>}
        {!loading && !error && bookmarks.length > 0 && (
          <p>
            You have saved {bookmarks.length}{" "}
            {bookmarks.length === 1 ? "resource" : "resources"}.
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error}</p>}
      </div>

      <div className="resource-actions" style={{ margin: "12px 0 20px" }}>
        <button
          className="bookmark-btn"
          type="button"
          onClick={refreshBookmarks}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh Bookmarks"}
        </button>
      </div>

      {!loading && !error && bookmarks.length === 0 && (
        <div className="resource-card">
          <div className="resource-info">
            <h2>No bookmarks yet 📚</h2>
            <p>
              Visit Browse Resources and use the bookmark option on any useful
              study material. Your saved resources will appear here.
            </p>
          </div>
        </div>
      )}

      <div className="resources-list">
        {bookmarks.map((resource) => (
          <div className="resource-card" key={resource.id}>
            <div className="resource-icon">📄</div>

            <div className="resource-info">
              <h2>{resource.title || "Untitled resource"}</h2>
              <p>
                <strong>Subject:</strong> {resource.subject || "Not specified"}
              </p>
              <p>
                <strong>Semester:</strong> {resource.semester || "Not specified"}
              </p>
              <p>
                <strong>Category:</strong> {resource.category || "Not specified"}
              </p>
              <p>
                <strong>Uploaded by:</strong> {resource.uploaded_by || "Student"}
              </p>
              {resource.created_at && (
                <p>
                  <strong>Uploaded on:</strong>{" "}
                  {new Date(resource.created_at).toLocaleDateString()}
                </p>
              )}
            </div>

            <div className="resource-actions">
              {resource.file_name ? (
                <>
                  <a
                    className="download-btn"
                    href={getPdfUrl(resource.file_name)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View PDF →
                  </a>
                  <a
                    className="download-btn"
                    href={getPdfUrl(resource.file_name)}
                    download={resource.file_name}
                  >
                    Download ↓
                  </a>
                </>
              ) : (
                <span>PDF file unavailable</span>
              )}

              <button
                className="bookmark-btn"
                type="button"
                onClick={() => removeBookmark(resource.id)}
                disabled={removingId !== null}
              >
                {removingId === resource.id ? "Removing..." : "🗑️ Remove Bookmark"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default MyBookmarks;
