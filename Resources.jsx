import { useEffect, useState } from "react";

const API_URL = "http://127.0.0.1:5000";

function Resources({ onBack, user, initialCategory = "All" }) {
  const [resources, setResources] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [likes, setLikes] = useState({});
  const [message, setMessage] = useState("Loading resources...");
  const [bookmarkMessage, setBookmarkMessage] = useState("");
  const [likeMessage, setLikeMessage] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [likingId, setLikingId] = useState(null);
  const [sharingId, setSharingId] = useState(null);
  const [shareMessage, setShareMessage] = useState("");
  const [downloadMessage, setDownloadMessage] = useState("");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(initialCategory);

  // Keep the selected category in sync when a dashboard category is opened.
  useEffect(() => {
    setCategory(initialCategory || "All");
  }, [initialCategory]);
  const [semester, setSemester] = useState("All");

  const userId = user?.id;

  // Fetch all resources
  useEffect(() => {
    let cancelled = false;

    async function fetchResources() {
      try {
        const response = await fetch(`${API_URL}/resources`);

        if (!response.ok) {
          throw new Error("Could not fetch resources.");
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("Invalid resource data.");
        }

        if (!cancelled) {
          setResources(data);
          setMessage("");
        }
      } catch {
        if (!cancelled) {
          setMessage("Cannot load resources. Please check the server.");
        }
      }
    }

    fetchResources();

    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch saved bookmarks
  useEffect(() => {
    let cancelled = false;

    async function fetchBookmarks() {
      if (!userId) {
        setBookmarks([]);
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/bookmarks/${userId}`
        );

        if (!response.ok) {
          throw new Error("Could not fetch bookmarks.");
        }

        const data = await response.json();

        if (!cancelled && Array.isArray(data)) {
          setBookmarks(data.map((resource) => resource.id));
        }
      } catch {
        if (!cancelled) {
          setBookmarkMessage("Could not load saved bookmarks.");
        }
      }
    }

    fetchBookmarks();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Fetch like counts and this user's like status
  useEffect(() => {
    let cancelled = false;

    async function fetchLikes() {
      if (!userId) {
        setLikes({});
        return;
      }

      try {
        const response = await fetch(`${API_URL}/likes/${userId}`);

        if (!response.ok) {
          throw new Error("Could not fetch likes.");
        }

        const data = await response.json();

        if (!cancelled && Array.isArray(data)) {
          const likesData = {};

          data.forEach((item) => {
            likesData[item.resource_id] = {
              count: Number(item.like_count),
              liked: item.liked_by_user,
            };
          });

          setLikes(likesData);
        }
      } catch {
        if (!cancelled) {
          setLikeMessage("Could not load likes. Please refresh.");
        }
      }
    }

    fetchLikes();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Add or remove a bookmark
  const toggleBookmark = async (resourceId) => {
    if (!userId || savingId !== null) return;

    const alreadySaved = bookmarks.includes(resourceId);

    setSavingId(resourceId);
    setBookmarkMessage("");

    try {
      const response = alreadySaved
        ? await fetch(
            `${API_URL}/bookmarks/${userId}/${resourceId}`,
            { method: "DELETE" }
          )
        : await fetch(`${API_URL}/bookmarks`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              user_id: userId,
              resource_id: resourceId,
            }),
          });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not update bookmark.");
      }

      setBookmarks((previous) =>
        alreadySaved
          ? previous.filter((id) => id !== resourceId)
          : previous.includes(resourceId)
          ? previous
          : [...previous, resourceId]
      );

      setBookmarkMessage(
        alreadySaved ? "Bookmark removed." : "Resource saved!"
      );
    } catch (error) {
      setBookmarkMessage(error.message || "Could not update bookmark.");
    } finally {
      setSavingId(null);
    }
  };

  // Add or remove a like
  const toggleLike = async (resourceId) => {
    if (!userId) {
      setLikeMessage("Please log in to like a resource.");
      return;
    }

    if (likingId !== null) return;

    const currentLike = likes[resourceId] || {
      count: 0,
      liked: false,
    };

    setLikingId(resourceId);
    setLikeMessage("");

    try {
      const response = currentLike.liked
        ? await fetch(
            `${API_URL}/likes/${userId}/${resourceId}`,
            { method: "DELETE" }
          )
        : await fetch(`${API_URL}/likes`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              user_id: userId,
              resource_id: resourceId,
            }),
          });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not update like.");
      }

      setLikes((previous) => ({
        ...previous,
        [resourceId]: {
          count: Math.max(
            0,
            (previous[resourceId]?.count || 0) +
              (currentLike.liked ? -1 : 1)
          ),
          liked: !currentLike.liked,
        },
      }));
    } catch (error) {
      setLikeMessage(error.message || "Could not update like.");
    } finally {
      setLikingId(null);
    }
  };


  // Download a resource PDF to the user's device
  const handleDownload = async (resource) => {
    if (!resource?.file_name) {
      setMessage("The file name for this resource is missing.");
      return;
    }

    try {
      setDownloadMessage(`Preparing ${resource.title || "your file"} for download...`);

      const response = await fetch(
        `${API_URL}/uploads/${encodeURIComponent(resource.file_name)}`
      );

      if (!response.ok) {
        throw new Error("Could not download this file. Please try again.");
      }

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = objectUrl;
      link.download = resource.file_name.split("/").pop() || "unishare-resource.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
      setDownloadMessage("Download started.");
      window.setTimeout(() => setDownloadMessage(""), 2500);
    } catch (error) {
      setDownloadMessage(error.message || "Download failed. Please try again.");
    }
  };

  // Share a resource using the device's share menu or copy its PDF link
  const handleShare = async (resource) => {
    if (!resource?.file_name) {
      setShareMessage("The file link for this resource is missing.");
      return;
    }

    const fileUrl = `${API_URL}/uploads/${encodeURIComponent(resource.file_name)}`;
    const shareText = `${resource.title || "UniShare resource"}\\nSubject: ${
      resource.subject || "Not specified"
    }\\nSemester: ${resource.semester || "Not specified"}\\n${fileUrl}`;

    setSharingId(resource.id);
    setShareMessage("");

    try {
      if (navigator.share) {
        await navigator.share({
          title: resource.title || "UniShare resource",
          text: shareText,
          url: fileUrl,
        });
        setShareMessage("Share menu opened successfully.");
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        setShareMessage("Resource details and PDF link copied!");
      } else {
        throw new Error("Sharing is not supported by this browser.");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        setShareMessage(error.message || "Could not share this resource.");
      }
    } finally {
      setSharingId(null);
    }
  };

  // Search and filter resources
  const filteredResources = resources.filter((resource) => {
    const searchText = search.toLowerCase().trim();

    const matchesSearch =
      resource.title?.toLowerCase().includes(searchText) ||
      resource.subject?.toLowerCase().includes(searchText) ||
      resource.category?.toLowerCase().includes(searchText);

    const matchesCategory =
      category === "All" || resource.category === category;

    const matchesSemester =
      semester === "All" || resource.semester === semester;

    return matchesSearch && matchesCategory && matchesSemester;
  });

  return (
    <div className="resources-page">
      <button className="back-btn" onClick={onBack}>
        ← Back to Dashboard
      </button>

      <div className="resources-header">
        <h1>📚 UniShare Resources</h1>
        <p>Find useful study material shared by students.</p>
      </div>

      <div className="resource-filters">
        <input
          type="text"
          placeholder="🔍 Search resources..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="All">All Categories</option>
          <option value="Notes">Notes</option>
          <option value="PYQs">PYQs</option>
          <option value="Important Questions">Important Questions</option>
          <option value="Study Tips">Study Tips</option>
        </select>

        <select
          value={semester}
          onChange={(event) => setSemester(event.target.value)}
        >
          <option value="All">All Semesters</option>
          {Array.from({ length: 8 }, (_, index) => (
            <option key={index + 1} value={`Semester ${index + 1}`}>
              {index + 1}
              {index === 0
                ? "st"
                : index === 1
                ? "nd"
                : index === 2
                ? "rd"
                : "th"}{" "}
              Semester
            </option>
          ))}
        </select>
      </div>

      {message && <p className="resources-message">{message}</p>}

      {bookmarkMessage && (
        <p className="resources-message" role="status">
          {bookmarkMessage}
        </p>
      )}

      {likeMessage && (
        <p className="resources-message" role="status">
          {likeMessage}
        </p>
      )}

      {shareMessage && (
        <p className="resources-message" role="status">
          {shareMessage}
        </p>
      )}

      {downloadMessage && (
        <p className="resources-message" role="status">
          {downloadMessage}
        </p>
      )}

      {!message && (
        <div className="resources-list">
          {filteredResources.map((resource) => {
            const isSaved = bookmarks.includes(resource.id);
            const likeData = likes[resource.id] || {
              count: 0,
              liked: false,
            };

            return (
              <div className="resource-card" key={resource.id}>
                <div className="resource-icon">📄</div>

                <div className="resource-info">
                  <h2>{resource.title}</h2>
                  <p>
                    <strong>Subject:</strong> {resource.subject}
                  </p>
                  <p>
                    <strong>Semester:</strong> {resource.semester}
                  </p>
                  <p>
                    <strong>Category:</strong> {resource.category}
                  </p>
                  <p>
                    <strong>Uploaded by:</strong>{" "}
                    {resource.uploaded_by || "Student"}
                  </p>

                  <p className="resource-like-count">
                    👍 {likeData.count}{" "}
                    {likeData.count === 1 ? "Like" : "Likes"}
                  </p>
                </div>

                <div className="resource-actions">
                  <a
                    className="download-btn"
                    href={`${API_URL}/uploads/${encodeURIComponent(
                      resource.file_name
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View PDF →
                  </a>

                  <button
                    className="download-btn"
                    type="button"
                    onClick={() => handleDownload(resource)}
                  >
                    ⬇ Download PDF
                  </button>

                  <button
                    className="share-btn"
                    type="button"
                    onClick={() => handleShare(resource)}
                    disabled={sharingId !== null}
                  >
                    {sharingId === resource.id ? "Sharing..." : "↗ Share"}
                  </button>

                  <button
                    className="bookmark-btn"
                    onClick={() => toggleBookmark(resource.id)}
                    disabled={savingId !== null || !userId}
                  >
                    {savingId === resource.id
                      ? "Saving..."
                      : isSaved
                      ? "🔖 Saved"
                      : "🔖 Save"}
                  </button>

                  <button
                    className="like-btn"
                    onClick={() => toggleLike(resource.id)}
                    disabled={likingId !== null || !userId}
                    aria-pressed={likeData.liked}
                  >
                    {likingId === resource.id
                      ? "Updating..."
                      : likeData.liked
                      ? "👍 Liked"
                      : "👍 Like"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!message && filteredResources.length === 0 && (
        <p className="resources-message">
          No resources found. Try changing your search or filters.
        </p>
      )}
    </div>
  );
}

export default Resources;