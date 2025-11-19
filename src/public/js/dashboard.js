document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("dashboardGrid");
  const emptyState = document.getElementById("dashboardEmpty");
  const modal = document.getElementById("photoModal");
  const modalOverlay = document.getElementById("photoModalOverlay");
  const modalClose = document.getElementById("photoModalClose");
  const modalImage = document.getElementById("photoModalImage");
  const modalAvatar = document.getElementById("photoModalAvatar");
  const modalAuthor = document.getElementById("photoModalAuthor");
  const modalDate = document.getElementById("photoModalDate");
  const modalCaption = document.getElementById("photoModalCaption");
  const saveButton = document.getElementById("photoSaveBtn");
  const defaultAvatar =
    document.querySelector(".user-avatar img")?.src ||
    "./img/pexels-photo-1704488.webp";
  let photosCache = [];
  let savedPhotoIds = new Set();
  let isAuthenticated = false;
  let currentPhoto = null;

  const updateSaveButton = () => {
    if (!saveButton) return;
    if (!currentPhoto) {
      saveButton.disabled = true;
      saveButton.textContent = "Save";
      saveButton.classList.remove("is-saved");
      return;
    }

    saveButton.disabled = false;

    if (!isAuthenticated) {
      saveButton.textContent = "Save";
      saveButton.classList.remove("is-saved");
      return;
    }

    const isSaved = savedPhotoIds.has(currentPhoto._id);
    saveButton.textContent = isSaved ? "Saved" : "Save";
    saveButton.classList.toggle("is-saved", isSaved);
  };

  const openModal = (photo) => {
    if (!photo) return;
    currentPhoto = photo;
    modal.removeAttribute("hidden");
    modalImage.src = photo.imageUrl;
    modalCaption.textContent = photo.caption || "No caption provided.";
    modalAuthor.textContent = photo.user?.name || "Anonymous";
    modalAvatar.src = photo.user?.avatarUrl || defaultAvatar;
    modalDate.textContent = new Date(photo.createdAt).toLocaleString();
    updateSaveButton();
  };

  const closeModal = () => {
    modal.setAttribute("hidden", "true");
    currentPhoto = null;
    updateSaveButton();
  };

  [modalOverlay, modalClose].forEach((el) =>
    el?.addEventListener("click", closeModal)
  );

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal();
    }
  });

  const renderPhotos = (photos) => {
    photosCache = photos;
    grid.innerHTML = "";

    if (!photos.length) {
      emptyState.hidden = false;
      return;
    }

    emptyState.hidden = true;

    photos.forEach((photo, index) => {
      const item = document.createElement("div");
      item.className = "masonry-item";
      item.dataset.index = index;

      const img = document.createElement("img");
      img.src = photo.imageUrl;
      img.alt = photo.caption || "Visiora photo";
      img.loading = "lazy";

      item.appendChild(img);
      grid.appendChild(item);
    });
  };

  grid.addEventListener("click", (event) => {
    const card = event.target.closest(".masonry-item");
    if (!card) return;
    const index = Number(card.dataset.index);
    const photo = photosCache[index];
    if (photo) openModal(photo);
  });

  const fetchSavedPhotoIds = async () => {
    try {
      const res = await fetch("/api/photos/saved", { credentials: "include" });
      if (res.status === 401) {
        isAuthenticated = false;
        savedPhotoIds = new Set();
        updateSaveButton();
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to load saved photos");
      }

      const savedPhotos = await res.json();
      savedPhotoIds = new Set(savedPhotos.map((photo) => photo._id));
      isAuthenticated = true;
      updateSaveButton();
    } catch (err) {
      console.error(err);
    }
  };

  saveButton?.addEventListener("click", async () => {
    if (!currentPhoto) return;

    if (!isAuthenticated) {
      window.location.href = "./login.html";
      return;
    }

    const photoId = currentPhoto._id;
    const isSaved = savedPhotoIds.has(photoId);

    try {
      const res = await fetch(`/api/photos/${photoId}/save`, {
        method: isSaved ? "DELETE" : "POST",
        credentials: "include",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Unable to update saved photo");
      }

      if (isSaved) {
        savedPhotoIds.delete(photoId);
      } else {
        savedPhotoIds.add(photoId);
      }
      updateSaveButton();
    } catch (err) {
      console.error(err);
      alert(err.message || "Unable to save photo right now.");
    }
  });

  const fetchPhotos = async () => {
    try {
      const res = await fetch("/api/photos", { credentials: "include" });

      if (!res.ok) {
        throw new Error("Failed to load photos");
      }

      const data = await res.json();
      renderPhotos(data);
    } catch (err) {
      console.error(err);
      emptyState.textContent = "Unable to load images right now.";
      emptyState.hidden = false;
    }
  };

  fetchPhotos();
  fetchSavedPhotoIds();
});
