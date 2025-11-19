document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("createForm");
  const fileInput = document.getElementById("fileInput");
  const dropArea = document.getElementById("pdf-upload-box");
  const preview = document.getElementById("preview");
  const captionInput = document.getElementById("captionInput");
  const statusEl = document.getElementById("uploadStatus");

  const setStatus = (message, type = "") => {
    statusEl.textContent = message;
    statusEl.className = `upload-status ${type}`;
  };

  const showPreview = (file) => {
    if (!file) {
      preview.hidden = true;
      preview.removeAttribute("src");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      preview.src = e.target.result;
      preview.hidden = false;
    };
    reader.readAsDataURL(file);
  };

  dropArea.addEventListener("click", () => fileInput.click());

  dropArea.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropArea.classList.add("dragover");
  });

  dropArea.addEventListener("dragleave", () => {
    dropArea.classList.remove("dragover");
  });

  dropArea.addEventListener("drop", (e) => {
    e.preventDefault();
    dropArea.classList.remove("dragover");
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      fileInput.files = e.dataTransfer.files;
      showPreview(file);
    }
  });

  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setStatus("Please select an image file.", "error");
      fileInput.value = "";
      return;
    }

    showPreview(file);
    setStatus("");
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const file = fileInput.files?.[0];
    if (!file) {
      setStatus("Select an image first.", "error");
      return;
    }

    setStatus("Uploading...", "");

    const formData = new FormData();
    formData.append("image", file);
    if (captionInput?.value.trim()) {
      formData.append("caption", captionInput.value.trim());
    }

    try {
      const res = await fetch("/api/photos", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (res.status === 401) {
        setStatus("Please login to upload.", "error");
        setTimeout(() => {
          window.location.href = "./login.html";
        }, 800);
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Upload failed");
      }

      setStatus("Upload successful! Redirecting...", "success");
      form.reset();
      showPreview(null);
      if (captionInput) {
        captionInput.value = "";
      }
      setTimeout(() => {
        window.location.href = "./profilePage.html";
      }, 1200);
    } catch (err) {
      console.error(err);
      setStatus(err.message || "Something went wrong.", "error");
    }
  });
});
