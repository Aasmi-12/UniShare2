import { useRef, useState } from "react";

const API_BASE = "http://127.0.0.1:5000";
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

function UploadResource({ user, onBack }) {
  const fileInputRef = useRef(null);
  const [formData, setFormData] = useState({
    title: "",
    subject: "",
    semester: "",
    category: "Notes",
  });
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");
  const [uploading, setUploading] = useState(false);

  const showMessage = (text, type = "info") => {
    setMessage(text);
    setMessageType(type);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  };

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0] || null;
    setFile(null);
    if (!selectedFile) return;

    const isPdf =
      selectedFile.type === "application/pdf" ||
      selectedFile.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      event.target.value = "";
      showMessage("Please select a PDF file only.", "error");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      event.target.value = "";
      showMessage("The PDF must be 10 MB or smaller.", "error");
      return;
    }

    setFile(selectedFile);
    showMessage("PDF selected successfully.", "success");
  };

  const resetForm = () => {
    setFormData({ title: "", subject: "", semester: "", category: "Notes" });
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (uploading) return;

    if (!user?.id) {
      showMessage("Please log in before uploading a resource.", "error");
      return;
    }
    if (!formData.title.trim() || !formData.subject.trim() || !formData.semester) {
      showMessage("Please complete the title, subject and semester fields.", "error");
      return;
    }
    if (!file) {
      showMessage("Please select a PDF file before uploading.", "error");
      return;
    }

    const uploadData = new FormData();
    uploadData.append("title", formData.title.trim());
    uploadData.append("subject", formData.subject.trim());
    uploadData.append("semester", formData.semester);
    uploadData.append("category", formData.category);
    uploadData.append("uploaded_by", String(user.id));
    uploadData.append("file", file);

    setUploading(true);
    showMessage("Uploading your resource. Please wait...", "info");

    try {
      const response = await fetch(`${API_BASE}/upload-resource`, {
        method: "POST",
        body: uploadData,
      });

      const contentType = response.headers.get("content-type") || "";
      const result = contentType.includes("application/json")
        ? await response.json()
        : {};

      if (!response.ok) {
        throw new Error(result.message || `Upload failed (HTTP ${response.status}).`);
      }

      resetForm();
      showMessage(result.message || "Resource uploaded successfully! 🎉", "success");
    } catch (error) {
      showMessage(
        error.message === "Failed to fetch"
          ? "Cannot connect to Flask. Make sure the backend is running on port 5000."
          : error.message || "Something went wrong while uploading.",
        "error"
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-page">
      <button type="button" className="back-btn" onClick={onBack} disabled={uploading}>
        ← Back to Dashboard
      </button>

      <div className="upload-card">
        <div className="upload-icon">📚</div>
        <h1>Upload Resource</h1>
        <p>Share useful study material with fellow students.</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="resource-title">Resource Title</label>
          <input
            id="resource-title"
            type="text"
            name="title"
            placeholder="Example: Data Structures Notes"
            value={formData.title}
            onChange={handleChange}
            maxLength={150}
            required
            disabled={uploading}
          />

          <label htmlFor="resource-subject">Subject</label>
          <input
            id="resource-subject"
            type="text"
            name="subject"
            placeholder="Example: Data Structures"
            value={formData.subject}
            onChange={handleChange}
            maxLength={100}
            required
            disabled={uploading}
          />

          <label htmlFor="resource-semester">Semester</label>
          <select
            id="resource-semester"
            name="semester"
            value={formData.semester}
            onChange={handleChange}
            required
            disabled={uploading}
          >
            <option value="">Select Semester</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((number) => (
              <option key={number} value={`Semester ${number}`}>
                Semester {number}
              </option>
            ))}
          </select>

          <label htmlFor="resource-category">Category</label>
          <select
            id="resource-category"
            name="category"
            value={formData.category}
            onChange={handleChange}
            disabled={uploading}
          >
            <option value="Notes">Notes</option>
            <option value="PYQs">Previous Year Questions</option>
            <option value="Important Questions">Important Questions</option>
            <option value="Study Tips">Study Tips</option>
          </select>

          <label htmlFor="resource-file">Upload PDF (maximum 10 MB)</label>
          <input
            ref={fileInputRef}
            id="resource-file"
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            required
            disabled={uploading}
          />

          {file && (
            <p className="selected-file">
              📄 Selected: {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB)
            </p>
          )}

          {message && (
            <p
              className="resources-message"
              role={messageType === "error" ? "alert" : "status"}
              aria-live="polite"
            >
              {message}
            </p>
          )}

          <button type="submit" className="upload-submit" disabled={uploading}>
            {uploading ? "Uploading..." : "Upload Resource"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default UploadResource;
