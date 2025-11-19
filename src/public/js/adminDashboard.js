const ADMIN_USERS_ENDPOINT = "/admin/users";
const PHOTOS_ENDPOINT = "/api/photos";
const LOGOUT_ENDPOINT = "/api/logout";

let tableBody;
let totalUsersEl;
let activeUsersEl;
let searchInput;
let searchButton;
let photosGrid;
let refreshPhotosBtn;
const state = {
  searchTerm: "",
};

const redirectIfUnauthorised = (statusCode) => {
  if (statusCode === 401 || statusCode === 403) {
    window.location.href = "./adminLogin.html";
    return true;
  }
  return false;
};

const setTableMessage = (message) => {
  if (!tableBody) return;
  tableBody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:20px;">${message}</td></tr>`;
};

const renderUsers = (users) => {
  if (!users.length) {
    setTableMessage("No users found for the current filters.");
    return;
  }

  const fragment = document.createDocumentFragment();
  users.forEach((user) => {
    const tr = document.createElement("tr");
    const actionCell =
      user.role === "admin"
        ? '<span style="color:#6b7280;">Protected</span>'
        : `<button class="btn btn-danger" data-user-id="${user._id}">Delete</button>`;
    tr.innerHTML = `
      <td>${user.name}</td>
      <td>${user.email}</td>
      <td><span>${user.role}</span></td>
      <td>
        ${actionCell}
      </td>
    `;
    fragment.appendChild(tr);
  });

  tableBody.innerHTML = "";
  tableBody.appendChild(fragment);
};

const formatDateTime = (value) => {
  if (!value) return "Unknown date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleString();
};

const setPhotosMessage = (message) => {
  if (!photosGrid) return;
  photosGrid.innerHTML = `<div class="photos-empty">${message}</div>`;
};

const renderPhotos = (photos) => {
  if (!photosGrid) return;

  if (!Array.isArray(photos) || photos.length === 0) {
    setPhotosMessage("No user photos uploaded yet.");
    return;
  }

  const fragment = document.createDocumentFragment();
  photos.forEach((photo) => {
    const card = document.createElement("article");
    card.className = "photo-card";

    const img = document.createElement("img");
    img.src = photo.imageUrl;
    img.alt = photo.caption || "User photo";
    img.loading = "lazy";
    card.appendChild(img);

    const meta = document.createElement("div");
    meta.className = "photo-meta";

    const owner = document.createElement("h4");
    owner.textContent = photo.user?.name || "Unknown user";
    meta.appendChild(owner);

    const caption = document.createElement("p");
    caption.className = "photo-caption";
    caption.textContent = photo.caption?.trim() || "No caption provided.";
    meta.appendChild(caption);

    const uploaded = document.createElement("p");
    uploaded.textContent = `Uploaded on ${formatDateTime(photo.createdAt)}`;
    meta.appendChild(uploaded);

    const actions = document.createElement("div");
    actions.className = "photo-actions";

    const photoIdLabel = document.createElement("span");
    photoIdLabel.className = "photo-id";
    photoIdLabel.textContent =
      photo._id?.slice(-6)?.toUpperCase() || "PHOTO";
    actions.appendChild(photoIdLabel);

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "btn btn-danger";
    deleteBtn.type = "button";
    deleteBtn.dataset.photoId = photo._id;
    deleteBtn.textContent = "Delete";
    actions.appendChild(deleteBtn);

    meta.appendChild(actions);
    card.appendChild(meta);
    fragment.appendChild(card);
  });

  photosGrid.innerHTML = "";
  photosGrid.appendChild(fragment);
};

const updateStats = (total, active) => {
  if (totalUsersEl) {
    totalUsersEl.textContent = total ?? 0;
  }
  if (activeUsersEl) {
    activeUsersEl.textContent = active ?? 0;
  }
};

const loadUsers = async (searchTerm = "") => {
  setTableMessage("Loading users...");
  try {
    const query = searchTerm ? `?search=${encodeURIComponent(searchTerm)}` : "";
    const response = await fetch(`${ADMIN_USERS_ENDPOINT}${query}`, {
      headers: {
        Accept: "application/json",
      },
      credentials: "include",
    });

    if (redirectIfUnauthorised(response.status)) {
      return;
    }

    if (!response.ok) {
      throw new Error("Unable to fetch users");
    }

    const data = await response.json();
    updateStats(data.totalUsers, data.activeUsers);
    renderUsers(data.users || []);
  } catch (err) {
    console.error("Failed to load users", err);
    setTableMessage("Failed to load users. Please refresh the page.");
  }
};

const loadPhotos = async () => {
  setPhotosMessage("Loading photos...");
  try {
    const response = await fetch(PHOTOS_ENDPOINT, {
      headers: { Accept: "application/json" },
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error("Unable to fetch photos");
    }

    const data = await response.json();
    renderPhotos(Array.isArray(data) ? data : []);
  } catch (err) {
    console.error("Failed to load photos", err);
    setPhotosMessage("Failed to load photos. Please refresh.");
  }
};

const handleDelete = async (id) => {
  if (!id || !confirm("Are you sure you want to delete this user?")) return;

  try {
    const response = await fetch(`${ADMIN_USERS_ENDPOINT}/${id}`, {
      method: "DELETE",
      headers: {
        Accept: "application/json",
      },
      credentials: "include",
    });

    if (redirectIfUnauthorised(response.status)) {
      return;
    }

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to delete user");
    }

    alert(result.message);
    loadUsers(state.searchTerm);
  } catch (err) {
    console.error("Delete User Failed:", err);
    alert(err.message || "Unable to delete user. Try again.");
  }
};

const handlePhotoDelete = async (photoId) => {
  if (!photoId || !confirm("Delete this photo?")) return;

  try {
    const response = await fetch(`${PHOTOS_ENDPOINT}/${photoId}`, {
      method: "DELETE",
      headers: {
        Accept: "application/json",
      },
      credentials: "include",
    });

    if (redirectIfUnauthorised(response.status)) {
      return;
    }

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to delete photo");
    }

    alert(result.message || "Photo deleted");
    loadPhotos();
  } catch (err) {
    console.error("Delete Photo Failed:", err);
    alert(err.message || "Unable to delete photo. Try again.");
  }
};

const handleLogout = async () => {
  try {
    await fetch(LOGOUT_ENDPOINT, { method: "POST", credentials: "include" });
  } catch (err) {
    console.error("Logout failed", err);
  } finally {
    window.location.href = "./adminLogin.html";
  }
};

document.addEventListener("DOMContentLoaded", () => {
  tableBody = document.getElementById("usersTableBody");
  totalUsersEl = document.getElementById("totalUsers");
  activeUsersEl = document.getElementById("activeUsers");
  searchInput = document.getElementById("searchInput");
  searchButton = document.getElementById("searchUsersBtn");
  photosGrid = document.getElementById("photosGrid");
  refreshPhotosBtn = document.getElementById("refreshPhotosBtn");

  if (searchButton) {
    searchButton.addEventListener("click", () => {
      state.searchTerm = searchInput?.value.trim() || "";
      loadUsers(state.searchTerm);
    });
  }

  if (searchInput) {
    searchInput.addEventListener("keyup", (event) => {
      if (event.key === "Enter") {
        state.searchTerm = searchInput.value.trim();
        loadUsers(state.searchTerm);
      }
    });
  }

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", handleLogout);
  }

  if (tableBody) {
    tableBody.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-user-id]");
      if (button) {
        handleDelete(button.getAttribute("data-user-id"));
      }
    });
  }

  if (photosGrid) {
    photosGrid.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-photo-id]");
      if (button) {
        handlePhotoDelete(button.getAttribute("data-photo-id"));
      }
    });
  }

  if (refreshPhotosBtn) {
    refreshPhotosBtn.addEventListener("click", () => {
      loadPhotos();
    });
  }

  loadUsers();
  loadPhotos();
});
