document.addEventListener("DOMContentLoaded", () => {
  const profileNav = document.querySelector(".profile-nav");
  const avatarWrapper = profileNav?.querySelector(".user-avatar img");

  if (!profileNav || !avatarWrapper) return;

  const defaultSrc = avatarWrapper.src;

  let logoutButton = document.getElementById("logoutButton");
  if (!logoutButton) {
    logoutButton = document.createElement("button");
    logoutButton.id = "logoutButton";
    logoutButton.className = "logout-button";
    logoutButton.textContent = "Logout";
    logoutButton.hidden = true;
    profileNav.appendChild(logoutButton);
  }

  const applyProfile = (user) => {
    if (user?.avatarUrl) {
      avatarWrapper.src = user.avatarUrl;
    } else {
      avatarWrapper.src = defaultSrc;
    }

    if (user?.name) {
      avatarWrapper.alt = `${user.name} avatar`;
    }

    logoutButton.hidden = false;
  };

  const resetProfile = () => {
    avatarWrapper.src = defaultSrc;
    logoutButton.hidden = true;
  };

  logoutButton.addEventListener("click", async () => {
    try {
      const res = await fetch("/api/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error("Failed to logout");
      }

      resetProfile();
      window.location.href = "./login.html";
    } catch (err) {
      console.error(err);
      alert("Unable to logout right now.");
    }
  });

  fetch("/api/me", { credentials: "include" })
    .then((res) => {
      if (!res.ok) {
        throw new Error(res.status);
      }
      return res.json();
    })
    .then(applyProfile)
    .catch(() => {
      resetProfile();
    });
});
