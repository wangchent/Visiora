document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("profileForm");
  const firstNameInput = document.getElementById("firstName");
  const lastNameInput = document.getElementById("lastName");
  const avatarInput = document.getElementById("avatarInput");
  const avatarPreview = document.getElementById("avatarPreview");
  const changeButton = document.getElementById("changeAvatar");
  const statusEl = document.getElementById("profileStatus");
  const defaultAvatar = avatarPreview?.src;
  const twoFactorStatusText = document.getElementById("twoFactorStatusText");
  const twoFactorSetupBtn = document.getElementById("twoFactorSetupBtn");
  const twoFactorSetupContainer = document.getElementById(
    "twoFactorSetupContainer"
  );
  const twoFactorQrImage = document.getElementById("twoFactorQrImage");
  const twoFactorSecretText = document.getElementById("twoFactorSecretText");
  const twoFactorVerifyForm = document.getElementById("twoFactorVerifyForm");
  const twoFactorCodeInput = document.getElementById("twoFactorCodeInput");
  const twoFactorVerifyButton = twoFactorVerifyForm?.querySelector("button");
  const twoFactorDisableSection = document.getElementById(
    "twoFactorDisableSection"
  );
  const twoFactorDisableForm = document.getElementById("twoFactorDisableForm");
  const twoFactorDisableCode = document.getElementById("twoFactorDisableCode");
  const twoFactorDisableButton =
    twoFactorDisableForm?.querySelector("button");
  const twoFactorStatusMessage = document.getElementById(
    "twoFactorStatusMessage"
  );

  const twoFactorState = {
    enabled: false,
  };

  const setStatus = (message, type = "") => {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.className = `status-text ${type}`;
  };

  const previewAvatar = (file) => {
    if (!avatarPreview) return;
    if (!file) {
      avatarPreview.src = defaultAvatar;
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      avatarPreview.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  const splitName = (fullName = "") => {
    const parts = fullName.trim().split(/\s+/);
    if (!parts.length) {
      return { first: "", last: "" };
    }
    const first = parts.shift();
    const last = parts.join(" ");
    return { first, last };
  };

  const setTwoFactorMessage = (message, type = "") => {
    if (!twoFactorStatusMessage) return;
    twoFactorStatusMessage.textContent = message;
    twoFactorStatusMessage.className = `status-text ${type}`.trim();
  };

  const updateTwoFactorStatus = (enabled) => {
    twoFactorState.enabled = Boolean(enabled);

    if (twoFactorStatusText) {
      twoFactorStatusText.textContent = enabled
        ? "Enabled. You'll need an authenticator code when logging in."
        : "Disabled. Protect your account with an authenticator app.";
    }

    if (twoFactorSetupBtn) {
      twoFactorSetupBtn.hidden = Boolean(enabled);
    }

    if (twoFactorDisableSection) {
      twoFactorDisableSection.classList.toggle("hidden", !enabled);
    }

    if (!enabled && twoFactorSetupContainer) {
      twoFactorSetupContainer.classList.add("hidden");
    }
  };

  const populateForm = (user) => {
    if (!user) return;
    const { first, last } = splitName(user.name || "");
    if (firstNameInput) firstNameInput.value = first;
    if (lastNameInput) lastNameInput.value = last;
    if (avatarPreview) {
      avatarPreview.src = user.avatarUrl || defaultAvatar;
    }
    updateTwoFactorStatus(Boolean(user.twoFactorEnabled));
  };

  const beginTwoFactorSetup = async () => {
    setTwoFactorMessage("Generating your QR code...");
    try {
      const res = await fetch("/api/2fa/setup", {
        method: "POST",
        credentials: "include",
      });

      if (res.status === 401) {
        window.location.href = "./login.html";
        return;
      }

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Unable to start 2FA setup.");
      }

      if (twoFactorQrImage) {
        twoFactorQrImage.src = data.qrCodeDataURL;
      }
      if (twoFactorSecretText) {
        twoFactorSecretText.textContent = data.base32;
      }
      twoFactorSetupContainer?.classList.remove("hidden");
      twoFactorCodeInput?.focus();
      setTwoFactorMessage(
        "Scan the QR code, then enter the code below to finish setup."
      );
    } catch (err) {
      console.error("2FA setup error:", err);
      setTwoFactorMessage(
        err.message || "Unable to start 2FA setup.",
        "error"
      );
    }
  };

  twoFactorSetupBtn?.addEventListener("click", () => {
    if (twoFactorState.enabled) {
      setTwoFactorMessage(
        "Disable the current 2FA setup before creating a new one.",
        "error"
      );
      return;
    }
    beginTwoFactorSetup();
  });

  twoFactorVerifyForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const token = twoFactorCodeInput?.value.trim();

    if (!token || token.length < 6) {
      setTwoFactorMessage("Enter the 6-digit code from your app.", "error");
      return;
    }

    setTwoFactorMessage("Verifying code...");
    if (twoFactorVerifyButton) {
      twoFactorVerifyButton.disabled = true;
    }

    try {
      const res = await fetch("/api/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        credentials: "include",
      });

      if (res.status === 401) {
        window.location.href = "./login.html";
        return;
      }

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Unable to verify code.");
      }

      updateTwoFactorStatus(true);
      setTwoFactorMessage(data.message || "Two-factor authentication enabled.", "success");
      twoFactorVerifyForm.reset();
      twoFactorSetupContainer?.classList.add("hidden");
      if (twoFactorSecretText) {
        twoFactorSecretText.textContent = "";
      }
      if (twoFactorQrImage) {
        twoFactorQrImage.removeAttribute("src");
      }
    } catch (err) {
      console.error("2FA verify error:", err);
      setTwoFactorMessage(err.message || "Invalid authentication code.", "error");
    } finally {
      if (twoFactorVerifyButton) {
        twoFactorVerifyButton.disabled = false;
      }
    }
  });

  twoFactorDisableForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const token = twoFactorDisableCode?.value.trim();

    if (!token || token.length < 6) {
      setTwoFactorMessage("Enter the code from your authenticator app.", "error");
      return;
    }

    setTwoFactorMessage("Disabling two-factor authentication...");
    if (twoFactorDisableButton) {
      twoFactorDisableButton.disabled = true;
    }

    try {
      const res = await fetch("/api/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        credentials: "include",
      });

      if (res.status === 401) {
        window.location.href = "./login.html";
        return;
      }

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Unable to disable 2FA.");
      }

      updateTwoFactorStatus(false);
      twoFactorDisableForm.reset();
      setTwoFactorMessage(
        data.message || "Two-factor authentication disabled.",
        "success"
      );
    } catch (err) {
      console.error("2FA disable error:", err);
      setTwoFactorMessage(err.message || "Unable to disable 2FA.", "error");
    } finally {
      if (twoFactorDisableButton) {
        twoFactorDisableButton.disabled = false;
      }
    }
  });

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
      populateForm(data);
    } catch (err) {
      console.error(err);
      setStatus("Unable to load profile.", "error");
    }
  };

  if (changeButton && avatarInput) {
    changeButton.addEventListener("click", () => avatarInput.click());
  }

  if (avatarInput) {
    avatarInput.addEventListener("change", () => {
      const file = avatarInput.files?.[0];
      if (file && file.type.startsWith("image/")) {
        previewAvatar(file);
        setStatus("");
      } else if (file) {
        setStatus("Please select an image file.", "error");
        avatarInput.value = "";
      }
    });
  }

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setStatus("Saving...");

      const formData = new FormData();
      if (firstNameInput) {
        formData.append("firstName", firstNameInput.value.trim());
      }
      if (lastNameInput) {
        formData.append("lastName", lastNameInput.value.trim());
      }
      if (avatarInput?.files?.[0]) {
        formData.append("avatar", avatarInput.files[0]);
      }

      try {
        const res = await fetch("/api/me", {
          method: "PUT",
          body: formData,
          credentials: "include",
        });

        if (res.status === 401) {
          window.location.href = "./login.html";
          return;
        }

        const text = await res.text();
        let data = {};
        if (text) {
          try {
            data = JSON.parse(text);
          } catch {
            data = {};
          }
        }

        if (!res.ok) {
          throw new Error(data.message || "Failed to update profile");
        }

        populateForm(data);
        setStatus("Profile updated successfully.", "success");

        if (avatarInput) {
          avatarInput.value = "";
        }
      } catch (err) {
        console.error(err);
        setStatus(err.message || "Something went wrong.", "error");
      }
    });
  }

  fetchProfile();
});
