document.addEventListener("DOMContentLoaded", () => {
  const nameEl = document.getElementById("profileName");
  const emailEl = document.getElementById("profileEmail");
  const avatarEl = document.getElementById("profileAvatar");
  const defaultAvatar = avatarEl?.src;
  const uploadsGallery = document.getElementById("profileGallery");
  const uploadsEmpty = document.getElementById("profileEmpty");
  const uploadsCountEl = document.getElementById("profilePhotoCount");
  const savedGallery = document.getElementById("savedGallery");
  const savedEmpty = document.getElementById("savedEmpty");
  const savedCountEl = document.getElementById("savedPhotoCount");
  let uploadedPhotos = [];
  let savedPhotos = [];

  const formatCount = (count, singular, plural) =>
    `${count} ${count === 1 ? singular : plural}`;

  const renderGallery = (photos, options) => {
    const { galleryEl, emptyEl, countEl, action } = options;
    galleryEl.innerHTML = "";

    if (countEl) {
      countEl.textContent = formatCount(
        photos.length,
        options.countLabel?.singular || "photo",
        options.countLabel?.plural || "photos"
      );
    }

    if (!photos.length) {
      emptyEl.hidden = false;
      return;
    }

    emptyEl.hidden = true;

    photos.forEach((photo) => {
      const tile = document.createElement("div");
      tile.className = "gallery-item";

      const img = document.createElement("img");
      img.src = photo.imageUrl;
      img.alt = photo.caption || "Gallery photo";
      img.loading = "lazy";

      tile.appendChild(img);

      if (action === "delete") {
        const deleteBtn = document.createElement("button");
        deleteBtn.className = "delete-photo-btn";
        deleteBtn.textContent = "Delete";
        deleteBtn.dataset.id = photo._id;
        tile.appendChild(deleteBtn);
      }

      if (action === "unsave") {
        const unsaveBtn = document.createElement("button");
        unsaveBtn.className = "unsave-photo-btn";
        unsaveBtn.textContent = "Unsave";
        unsaveBtn.dataset.id = photo._id;
        tile.appendChild(unsaveBtn);
      }

      galleryEl.appendChild(tile);
    });
  };

  const fetchMyPhotos = async () => {
    try {
      const res = await fetch("/api/photos/me", { credentials: "include" });
      if (res.status === 401) {
        window.location.href = "./login.html";
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to load gallery");
      }

      uploadedPhotos = await res.json();
      renderGallery(uploadedPhotos, {
        galleryEl: uploadsGallery,
        emptyEl: uploadsEmpty,
        countEl: uploadsCountEl,
        action: "delete",
        countLabel: { singular: "photo", plural: "photos" },
      });
    } catch (err) {
      console.error(err);
      uploadsEmpty.textContent = "Unable to load your gallery.";
      uploadsEmpty.hidden = false;
      if (uploadsCountEl) uploadsCountEl.textContent = "0 photos";
    }
  };

  const fetchSavedPhotos = async () => {
    try {
      const res = await fetch("/api/photos/saved", { credentials: "include" });
      if (res.status === 401) {
        window.location.href = "./login.html";
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to load saved photos");
      }

      savedPhotos = await res.json();
      renderGallery(savedPhotos, {
        galleryEl: savedGallery,
        emptyEl: savedEmpty,
        countEl: savedCountEl,
        action: "unsave",
        countLabel: { singular: "pin", plural: "pins" },
      });
    } catch (err) {
      console.error(err);
      savedEmpty.textContent = "Unable to load your saved photos.";
      savedEmpty.hidden = false;
      if (savedCountEl) savedCountEl.textContent = "0 pins";
    }
  };

  const fetchProfile = async () => {
    try {
      const res = await fetch("/api/me", { credentials: "include" });
      if (res.status === 401) {
        window.location.href = "./login.html";
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to load profile");
      }

      const data = await res.json();
      nameEl.textContent = data.name || "Your profile";
      if (emailEl) {
        emailEl.textContent = data.email || "";
      }
      if (avatarEl) {
        avatarEl.src = data.avatarUrl || defaultAvatar;
      }
    } catch (err) {
      console.error(err);
      nameEl.textContent = "Unable to load profile";
      if (emailEl) {
        emailEl.textContent = "";
      }
      if (avatarEl) {
        avatarEl.src = defaultAvatar;
      }
    }
  };

  uploadsGallery.addEventListener("click", async (event) => {
    const btn = event.target.closest(".delete-photo-btn");
    if (!btn) return;

    const photoId = btn.dataset.id;
    if (!photoId) return;

    const confirmed = window.confirm("Delete this photo?");
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/photos/${photoId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Unable to delete photo");
      }

      uploadedPhotos = uploadedPhotos.filter((photo) => photo._id !== photoId);
      renderGallery(uploadedPhotos, {
        galleryEl: uploadsGallery,
        emptyEl: uploadsEmpty,
        countEl: uploadsCountEl,
        action: "delete",
        countLabel: { singular: "photo", plural: "photos" },
      });
    } catch (err) {
      console.error(err);
      alert(err.message || "Failed to delete photo.");
    }
  });

  savedGallery.addEventListener("click", async (event) => {
    const btn = event.target.closest(".unsave-photo-btn");
    if (!btn) return;
    const photoId = btn.dataset.id;
    if (!photoId) return;

    try {
      const res = await fetch(`/api/photos/${photoId}/save`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Unable to remove photo");
      }

      savedPhotos = savedPhotos.filter((photo) => photo._id !== photoId);
      renderGallery(savedPhotos, {
        galleryEl: savedGallery,
        emptyEl: savedEmpty,
        countEl: savedCountEl,
        action: "unsave",
        countLabel: { singular: "pin", plural: "pins" },
      });
    } catch (err) {
      console.error(err);
      alert(err.message || "Failed to remove saved photo.");
    }
  });

  fetchProfile();
  fetchMyPhotos();
  fetchSavedPhotos();
});
