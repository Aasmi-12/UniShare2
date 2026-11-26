import { useEffect, useState } from "react";
import "./App.css";
import Signup from "./Signup";
import UploadResource from "./UploadResource";
import MyUploads from "./MyUploads";
import Resources from "./Resources";
import MyBookmarks from "./MyBookmarks";

function MyProfile({ user, onBack }) {
  const [uploadCount, setUploadCount] = useState(null);
  const [bookmarkCount, setBookmarkCount] = useState(null);
  const [profileMessage, setProfileMessage] = useState("Loading profile statistics...");

  useEffect(() => {
    let cancelled = false;

    async function loadProfileStats() {
      if (!user?.id) {
        setProfileMessage("Please log in to view your profile.");
        return;
      }

      try {
        const [uploadsResponse, bookmarksResponse] = await Promise.all([
          fetch(`http://127.0.0.1:5000/my-resources/${user.id}`),
          fetch(`http://127.0.0.1:5000/bookmarks/${user.id}`),
        ]);

        if (!uploadsResponse.ok || !bookmarksResponse.ok) {
          throw new Error("Could not load profile statistics.");
        }

        const [uploads, bookmarks] = await Promise.all([
          uploadsResponse.json(),
          bookmarksResponse.json(),
        ]);

        if (!cancelled) {
          setUploadCount(Array.isArray(uploads) ? uploads.length : 0);
          setBookmarkCount(Array.isArray(bookmarks) ? bookmarks.length : 0);
          setProfileMessage("");
        }
      } catch (error) {
        if (!cancelled) {
          setProfileMessage(error.message || "Could not load profile statistics.");
          setUploadCount(0);
          setBookmarkCount(0);
        }
      }
    }

    loadProfileStats();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return (
    <div className="dashboard-page">
      <nav className="dashboard-navbar">
        <div className="logo">
          <img src="/dav-logo.png" alt="DAV University Logo" />
          <span>UniShare</span> 🎓
        </div>
        <div className="dashboard-user">
          <span>Hi, {user?.name || "Student"} 👋</span>
        </div>
      </nav>

      <main className="dashboard-content">
        <button className="back-btn" onClick={onBack}>
          ← Back to Dashboard
        </button>

        <section className="profile-card">
          <div className="profile-avatar" aria-hidden="true">
            {user?.name?.trim()?.charAt(0)?.toUpperCase() || "S"}
          </div>
          <p className="profile-eyebrow">UNISHARE ACCOUNT</p>
          <h1>My Profile</h1>
          <p className="profile-subtitle">Your student account information</p>

          <div className="profile-details">
            <div className="profile-detail">
              <span>Full Name</span>
              <strong>{user?.name || "Not available"}</strong>
            </div>
            <div className="profile-detail">
              <span>Email Address</span>
              <strong>{user?.email || "Not available"}</strong>
            </div>
            <div className="profile-detail">
              <span>Account ID</span>
              <strong>{user?.id ?? "Not available"}</strong>
            </div>
          </div>

          {profileMessage && (
            <p className="resources-message" role="status">
              {profileMessage}
            </p>
          )}

          <div className="profile-stats">
            <div className="profile-stat">
              <span>📤</span>
              <strong>{uploadCount === null ? "—" : uploadCount}</strong>
              <p>Resources Uploaded</p>
            </div>
            <div className="profile-stat">
              <span>🔖</span>
              <strong>{bookmarkCount === null ? "—" : bookmarkCount}</strong>
              <p>Saved Resources</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function App() {
  const [page, setPage] = useState("home");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
  });

  const [loginMessage, setLoginMessage] = useState("");

  const [currentUser, setCurrentUser] = useState(null);
  const [dashboardResources, setDashboardResources] = useState([]);
  const [dashboardResourcesLoading, setDashboardResourcesLoading] = useState(false);
  const [dashboardResourcesError, setDashboardResourcesError] = useState("");
  const [dashboardStats, setDashboardStats] = useState({
    totalResources: null,
    myUploads: null,
    myBookmarks: null,
  });
  const [dashboardStatsError, setDashboardStatsError] = useState("");

  // Load live dashboard statistics for the signed-in student.
  useEffect(() => {
    if (page !== "dashboard" || !currentUser?.id) return;

    let cancelled = false;

    async function loadDashboardStats() {
      setDashboardStatsError("");

      try {
        const [resourcesResponse, uploadsResponse, bookmarksResponse] = await Promise.all([
          fetch("http://127.0.0.1:5000/resources"),
          fetch(`http://127.0.0.1:5000/my-resources/${currentUser.id}`),
          fetch(`http://127.0.0.1:5000/bookmarks/${currentUser.id}`),
        ]);

        if (!resourcesResponse.ok || !uploadsResponse.ok || !bookmarksResponse.ok) {
          throw new Error("Could not load dashboard statistics.");
        }

        const [resources, uploads, bookmarks] = await Promise.all([
          resourcesResponse.json(),
          uploadsResponse.json(),
          bookmarksResponse.json(),
        ]);

        if (!Array.isArray(resources) || !Array.isArray(uploads) || !Array.isArray(bookmarks)) {
          throw new Error("The server returned invalid dashboard statistics.");
        }

        if (!cancelled) {
          setDashboardStats({
            totalResources: resources.length,
            myUploads: uploads.length,
            myBookmarks: bookmarks.length,
          });
        }
      } catch (error) {
        if (!cancelled) {
          setDashboardStatsError(error.message || "Unable to load dashboard statistics.");
        }
      }
    }

    loadDashboardStats();

    return () => {
      cancelled = true;
    };
  }, [page, currentUser?.id]);

  // Load recent resources whenever the dashboard is opened.
  // Returning from the upload page refreshes this list automatically.
  useEffect(() => {
    if (page !== "dashboard") return;

    let cancelled = false;

    async function loadDashboardResources() {
      setDashboardResourcesLoading(true);
      setDashboardResourcesError("");

      try {
        const response = await fetch("http://127.0.0.1:5000/resources");

        if (!response.ok) {
          throw new Error("Could not load recent resources.");
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("The server returned invalid resource data.");
        }

        // Resource IDs are normally auto-incrementing, so descending IDs
        // show the newest uploads first.
        const sortedResources = [...data].sort((a, b) => {
          const aId = Number(a.id);
          const bId = Number(b.id);

          if (Number.isFinite(aId) && Number.isFinite(bId)) {
            return bId - aId;
          }

          return 0;
        });

        if (!cancelled) {
          setDashboardResources(sortedResources.slice(0, 3));
        }
      } catch (error) {
        if (!cancelled) {
          setDashboardResourcesError(
            error.message || "Unable to load recent resources."
          );
          setDashboardResources([]);
        }
      } finally {
        if (!cancelled) {
          setDashboardResourcesLoading(false);
        }
      }
    }

    loadDashboardResources();

    return () => {
      cancelled = true;
    };
  }, [page]);

  // ==============================
  // LOGIN INPUT
  // ==============================

  const handleLoginChange = (e) => {
    setLoginData({
      ...loginData,
      [e.target.name]: e.target.value,
    });
  };

  // ==============================
  // LOGIN
  // ==============================

  const handleLogin = async (e) => {
    e.preventDefault();

    setLoginMessage("Logging in...");

    try {
      const response = await fetch(
        "http://127.0.0.1:5000/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(loginData),
        }
      );

      const data = await response.json();

      if (response.ok) {
        setCurrentUser(data.user);
        setLoginMessage("");
        setPage("dashboard");

        setLoginData({
          email: "",
          password: "",
        });
      } else {
        setLoginMessage(
          data.message || "Invalid email or password."
        );
      }
    } catch (error) {
      setLoginMessage(
        "Cannot connect to server. Please start Flask."
      );
    }
  };
  // ==============================
// UPLOAD RESOURCE PAGE
// ==============================

if (page === "upload") {
  return (
    <UploadResource
      user={currentUser}
      onBack={() => setPage("dashboard")}
    />
  );
}

// ==============================
// RESOURCES PAGE
// ==============================

if (page === "resources") {
  return (
    <Resources
      user={currentUser}
      onBack={() => setPage("dashboard")}
      initialCategory={selectedCategory}
    />
  );
}

// ==============================
// MY UPLOADS PAGE
// ==============================

if (page === "myuploads") {
  return (
    <MyUploads
      user={currentUser}
      onBack={() => setPage("dashboard")}
    />
  );
}
// ==============================
// MY BOOKMARKS PAGE
// ==============================

if (page === "mybookmarks") {
  return (
    <MyBookmarks
      user={currentUser}
      onBack={() => setPage("dashboard")}
    />
  );
}
  // ==============================
  // MY PROFILE PAGE
  // ==============================

  if (page === "profile") {
    return (
      <MyProfile
        user={currentUser}
        onBack={() => setPage("dashboard")}
      />
    );
  }

  // ==============================
  // DASHBOARD
  // ==============================

  if (page === "dashboard") {
    return (
      <div className="dashboard-page">

        <nav className="dashboard-navbar">

          <div className="logo">
          <img src="/dav-logo.png" alt="DAV University Logo" />
           <span>UniShare</span> 🎓
            </div>

          <div className="dashboard-user">
            <span>
              Hi, {currentUser?.name} 👋
            </span>

            <button
              onClick={() => setPage("profile")}
            >
              👤 My Profile
            </button>

            <button
              onClick={() => {
                setCurrentUser(null);
                setPage("home");
              }}
            >
              Logout
            </button>
          </div>

        </nav>


        <main className="dashboard-content">

          <div className="dashboard-welcome">

            <p>WELCOME BACK 👋</p>

            <h1>
              Hello, {currentUser?.name}!
            </h1>

            <span>
              Your university study hub is ready.
            </span>

          </div>


          <section className="dashboard-stats" aria-label="Your UniShare statistics">
            <div className="dashboard-stat-card">
              <span>📚</span>
              <div>
                <strong>{dashboardStats.totalResources ?? "—"}</strong>
                <p>Total Resources</p>
              </div>
            </div>
            <div className="dashboard-stat-card">
              <span>📤</span>
              <div>
                <strong>{dashboardStats.myUploads ?? "—"}</strong>
                <p>My Uploads</p>
              </div>
            </div>
            <div className="dashboard-stat-card">
              <span>🔖</span>
              <div>
                <strong>{dashboardStats.myBookmarks ?? "—"}</strong>
                <p>Saved Resources</p>
              </div>
            </div>
          </section>
          {dashboardStatsError && (
            <p className="resources-message" role="status">{dashboardStatsError}</p>
          )}

          <div className="dashboard-grid">

            <div className="dashboard-card">
              <div className="dashboard-card-icon">
                📚
              </div>

              <h2>Notes</h2>

              <p>
                Find and share useful university notes.
              </p>

              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("Notes");
                  setPage("resources");
                }}
              >
                Explore Notes →
              </button>
            </div>


            <div className="dashboard-card">
              <div className="dashboard-card-icon">
                📝
              </div>

              <h2>PYQs</h2>

              <p>
                Practice previous year question papers.
              </p>

              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("PYQs");
                  setPage("resources");
                }}
              >
                Explore PYQs →
              </button>
            </div>


            <div className="dashboard-card">
              <div className="dashboard-card-icon">
                ⭐
              </div>

              <h2>Important Questions</h2>

              <p>
                Find important questions for your exams.
              </p>

              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("Important Questions");
                  setPage("resources");
                }}
              >
                Explore →
              </button>
            </div>


            <div className="dashboard-card">
              <div className="dashboard-card-icon">
                ⬆️
              </div>

              <h2>Upload Resource</h2>

              <p>
                Share your notes and resources with students.
              </p>

              <button
               onClick={() => setPage("upload")}
              >
              Upload →
              </button>
            </div>


            <div
              className="dashboard-card"
              onClick={() => setPage("resources")}
            >
              <div className="dashboard-card-icon">
                📚
              </div>

              <h2>Browse Resources</h2>

              <p>
                Search notes, PYQs and study material shared by students.
              </p>

              <button>
                Explore Resources →
              </button>
            </div>


            <div
              className="dashboard-card"
              onClick={() => setPage("myuploads")}
            >
              <div className="dashboard-card-icon">
                📤
              </div>

              <h2>My Uploads</h2>

              <p>
                View the resources you have shared with students.
              </p>

              <button>
                View My Uploads →
              </button>
            </div>

            <div
              className="dashboard-card"
              onClick={() => setPage("mybookmarks")}
            >
              <div className="dashboard-card-icon">
                🔖
              </div>

              <h2>My Bookmarks</h2>

              <p>
                Access your saved notes, PYQs and study materials.
              </p>

              <button>
                View Bookmarks →
              </button>
            </div>

            <div
              className="dashboard-card"
              onClick={() => setPage("profile")}
            >
              <div className="dashboard-card-icon">👤</div>
              <h2>My Profile</h2>
              <p>View your account details and UniShare activity.</p>
              <button type="button">View Profile →</button>
            </div>

          </div>


          <section className="dashboard-recent">

            <div className="dashboard-section-title">

              <div>
                <p>YOUR HUB</p>
                <h2>Recently Shared Resources</h2>
              </div>

              <button type="button" onClick={() => setPage("resources")}>
                View All
              </button>

            </div>

            {dashboardResourcesLoading && (
              <p className="resources-message" role="status">
                Loading recent resources...
              </p>
            )}

            {dashboardResourcesError && (
              <p className="resources-message" role="alert">
                {dashboardResourcesError}
              </p>
            )}

            {!dashboardResourcesLoading &&
              !dashboardResourcesError &&
              dashboardResources.length === 0 && (
                <p className="resources-message">
                  No resources have been uploaded yet. Be the first to share one!
                </p>
              )}

            {!dashboardResourcesLoading &&
              dashboardResources.map((resource) => (
                <div className="dashboard-resource" key={resource.id}>
                  <span className="resource-file-icon">📄</span>

                  <div>
                    <h3>{resource.title || "Untitled Resource"}</h3>
                    <p>
                      {resource.subject || "Subject not specified"} •{" "}
                      {resource.semester || "Semester not specified"} •{" "}
                      {resource.category || "Resource"}
                    </p>
                  </div>

                  {resource.file_name ? (
                    <a
                      className="dashboard-resource-view"
                      href={`http://127.0.0.1:5000/uploads/${encodeURIComponent(
                        resource.file_name
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPage("resources")}
                    >
                      Browse
                    </button>
                  )}
                </div>
              ))}

          </section>

        </main>

      </div>
    );
  }

  // ==============================
  // LOGIN PAGE
  // ==============================

  if (page === "login") {
    return (
      <div className="login-page">

        <button
          className="back-btn"
          onClick={() => {
            setPage("home");
            setLoginMessage("");
          }}
        >
          ← Back to Home
        </button>

        <div className="login-card">

          <div className="login-icon">
            🎓
          </div>

          <h1>Welcome Back!</h1>

          <p>
            Login to your UniShare account
          </p>

          <form onSubmit={handleLogin}>

            <input
              type="email"
              name="email"
              placeholder="University Email"
              value={loginData.email}
              onChange={handleLoginChange}
              required
            />

            <input
              type="password"
              name="password"
              placeholder="Password"
              value={loginData.password}
              onChange={handleLoginChange}
              required
            />

            <button
              type="submit"
              className="login-submit"
            >
              Login
            </button>

          </form>

          {loginMessage && (
            <p className="login-message">
              {loginMessage}
            </p>
          )}

          <p className="login-signup-text">

            Don't have an account?{" "}

            <button
              type="button"
              onClick={() => {
                setPage("signup");
                setLoginMessage("");
              }}
            >
              Sign Up
            </button>

          </p>

        </div>

      </div>
    );
  }

  // ==============================
  // SIGNUP PAGE
  // ==============================

  if (page === "signup") {
    return (
      <div>

        <button
          className="back-btn"
          onClick={() => setPage("home")}
        >
          ← Back to Home
        </button>

        <Signup />

      </div>
    );
  }

  // ==============================
  // HOME PAGE
  // ==============================

  return (
    <div className="app">

      <nav className="navbar">

        <div className="logo">
          Uni<span>Share</span> 🎓
        </div>

        <div className="nav-links">

          <a href="#home">
            Home
          </a>

          <a href="#resources">
            Resources
          </a>

          <a href="#about">
            About
          </a>

        </div>

        <div className="nav-buttons">

          <button
            className="login-btn"
            onClick={() => setPage("login")}
          >
            Login
          </button>

          <button
            className="signup-btn"
            onClick={() => setPage("signup")}
          >
            Sign Up
          </button>

        </div>

      </nav>


      <section
        className="hero-section"
        id="home"
      >

        <div className="hero-content">

          <p className="welcome">
            WELCOME TO UNISHARE 🎓
          </p>

          <h1>
            Your University
            <br />
            <span>Study Hub</span>
          </h1>

          <p className="hero-text">
            Notes, PYQs, Important Questions and Study Tips —
            everything you need for your university journey,
            all in one place.
          </p>

          <div className="search-box">

            <input
              type="text"
              placeholder="Search notes, PYQs, subjects..."
            />

            <button>
              Search 🔍
            </button>

          </div>

        </div>

      </section>


      <section
        className="resources-section"
        id="resources"
      >

        <div className="section-heading">

          <p>
            EXPLORE
          </p>

          <h2>
            What are you looking for?
          </h2>

        </div>


        <div className="category-grid">

          <div className="category-card">

            <div className="category-icon">
              📚
            </div>

            <h3>
              Notes
            </h3>

            <p>
              Find subject-wise notes shared by students.
            </p>

            <button>
              Explore →
            </button>

          </div>


          <div className="category-card">

            <div className="category-icon">
              📝
            </div>

            <h3>
              PYQs
            </h3>

            <p>
              Practice previous year question papers.
            </p>

            <button>
              Explore →
            </button>

          </div>


          <div className="category-card">

            <div className="category-icon">
              ⭐
            </div>

            <h3>
              Important Questions
            </h3>

            <p>
              Prepare the questions that matter the most.
            </p>

            <button>
              Explore →
            </button>

          </div>


          <div className="category-card">

            <div className="category-icon">
              💡
            </div>

            <h3>
              Study Tips
            </h3>

            <p>
              Useful tips and strategies from fellow students.
            </p>

            <button>
              Explore →
            </button>

          </div>

        </div>

      </section>


      <section className="latest-section">

        <div className="section-heading">

          <p>
            LATEST
          </p>

          <h2>
            Recently Shared Resources
          </h2>

        </div>


        <div className="resource-list">

          <div className="resource-card">

            <div className="resource-icon">
              📄
            </div>

            <div className="resource-info">

              <h3>
                Data Structures Notes
              </h3>

              <p>
                CSE • Semester 5 • Notes
              </p>

            </div>

            <button>
              View
            </button>

          </div>


          <div className="resource-card">

            <div className="resource-icon">
              📄
            </div>

            <div className="resource-info">

              <h3>
                DBMS Previous Year Questions
              </h3>

              <p>
                CSE • Semester 5 • PYQs
              </p>

            </div>

            <button>
              View
            </button>

          </div>


          <div className="resource-card">

            <div className="resource-icon">
              📄
            </div>

            <div className="resource-info">

              <h3>
                Theory of Computation
              </h3>

              <p>
                CSE • Semester 5 • Important Questions
              </p>

            </div>

            <button>
              View
            </button>

          </div>

        </div>

      </section>


      <footer>

        <h2>
          UniShare 🎓
        </h2>

        <p>
          Your University Study Hub
        </p>

        <p className="copyright">
          © 2026 UniShare. Built for students, by students.
        </p>

      </footer>

    </div>
  );
}

export default App;










