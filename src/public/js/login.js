document.addEventListener("DOMContentLoaded", () => {
  const loginForm = document.querySelector("form");
  const forgotLink = document.querySelector(".forgot-password a");
  const forgotModal = document.getElementById("forgotPasswordModal");
  const closeForgotModal = document.getElementById("closeForgotModal");
  const requestOtpForm = document.getElementById("requestOtpForm");
  const resetPasswordForm = document.getElementById("resetPasswordForm");
  const resetEmailInput = document.getElementById("resetEmail");
  const otpEmailDisplay = document.getElementById("otpEmailDisplay");
  const otpInput = document.getElementById("otpInput");
  const newPasswordInput = document.getElementById("newPasswordInput");
  const confirmPasswordInput = document.getElementById("confirmPasswordInput");
  const forgotStatus = document.getElementById("forgotStatus");
  const requestOtpButton = requestOtpForm?.querySelector("button");
  const resetPasswordButton = resetPasswordForm?.querySelector("button");

  const twoFactorModal = document.getElementById("twoFactorModal");
  const closeTwoFactorModalBtn = document.getElementById("closeTwoFactorModal");
  const twoFactorForm = document.getElementById("twoFactorForm");
  const twoFactorCodeInput = document.getElementById("twoFactorCodeInput");
  const twoFactorStatus = document.getElementById("twoFactorStatus");
  const twoFactorEmailDisplay = document.getElementById("twoFactorEmailDisplay");

  let otpEmail = "";
  const initialRequestLabel = requestOtpButton?.textContent || "Send OTP";
  const state = {
    pendingLogin: { email: "", password: "" },
    awaitingTwoFactor: false,
  };

  const toggleModalVisibility = (modal, open) => {
    if (!modal) return;
    if (open) {
      modal.classList.add("open");
      modal.setAttribute("aria-hidden", "false");
    } else {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    }
  };

  /*
   * Forgot password modal logic
   */
  const setForgotStatus = (message, isError = false) => {
    if (!forgotStatus) return;
    forgotStatus.textContent = message;
    forgotStatus.classList.toggle("error", Boolean(isError));
  };

  const resetForgotModalState = () => {
    requestOtpForm?.reset();
    resetPasswordForm?.reset();
    resetPasswordForm?.classList.add("hidden");
    otpEmail = "";
    setForgotStatus("");
    if (requestOtpButton) {
      requestOtpButton.textContent = initialRequestLabel;
    }
  };

  const openForgotModal = () => {
    resetForgotModalState();
    toggleModalVisibility(forgotModal, true);
    resetEmailInput?.focus();
  };

  const closeForgotModalHandler = () => {
    toggleModalVisibility(forgotModal, false);
  };

  forgotLink?.addEventListener("click", (event) => {
    event.preventDefault();
    openForgotModal();
  });

  closeForgotModal?.addEventListener("click", closeForgotModalHandler);

  forgotModal?.addEventListener("click", (event) => {
    if (event.target === forgotModal) {
      closeForgotModalHandler();
    }
  });

  const showPasswordResetForm = (email) => {
    otpEmail = email;
    if (otpEmailDisplay) {
      otpEmailDisplay.textContent = email;
    }
    resetPasswordForm?.classList.remove("hidden");
    resetPasswordForm?.reset();
    setForgotStatus("OTP sent. Check your email inbox.", false);
    otpInput?.focus();
    if (requestOtpButton) {
      requestOtpButton.textContent = "Resend OTP";
    }
  };

  requestOtpForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = resetEmailInput.value.trim().toLowerCase();

    if (!email) {
      setForgotStatus("Please enter a valid email address.", true);
      return;
    }

    setForgotStatus("Sending OTP...", false);
    if (requestOtpButton) {
      requestOtpButton.disabled = true;
    }

    try {
      const response = await fetch("/api/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to send OTP");
      }

      showPasswordResetForm(email);
      setForgotStatus(result.message || "OTP sent successfully.", false);
    } catch (err) {
      console.error("Send OTP error:", err);
      setForgotStatus(err.message || "Unable to send OTP right now.", true);
    } finally {
      if (requestOtpButton) {
        requestOtpButton.disabled = false;
      }
    }
  });

  resetPasswordForm?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = resetEmailInput.value.trim().toLowerCase();
    const otp = otpInput.value.trim();
    const newPassword = newPasswordInput.value.trim();
    const confirmPassword = confirmPasswordInput.value.trim();

    if (!otpEmail || otpEmail !== email) {
      setForgotStatus("Request an OTP for this email before resetting.", true);
      return;
    }

    if (!otp || otp.length < 6) {
      setForgotStatus("Enter the 6-digit OTP sent to your email.", true);
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      setForgotStatus("Password must be at least 6 characters.", true);
      return;
    }

    if (newPassword !== confirmPassword) {
      setForgotStatus("Passwords do not match.", true);
      return;
    }

    setForgotStatus("Resetting password...", false);
    if (resetPasswordButton) {
      resetPasswordButton.disabled = true;
    }

    try {
      const response = await fetch("/api/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, newPassword, confirmPassword }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to reset password");
      }

      setForgotStatus(result.message || "Password reset successfully.");
      setTimeout(() => {
        closeForgotModalHandler();
      }, 1400);
    } catch (err) {
      console.error("Reset password error:", err);
      setForgotStatus(err.message || "Unable to reset password.", true);
    } finally {
      if (resetPasswordButton) {
        resetPasswordButton.disabled = false;
      }
    }
  });

  /*
   * Login + two-factor logic
   */
  const setTwoFactorStatus = (message, isError = false) => {
    if (!twoFactorStatus) return;
    twoFactorStatus.textContent = message;
    twoFactorStatus.classList.toggle("error", Boolean(isError));
  };

  const openTwoFactorModal = (email, password, infoMessage) => {
    state.pendingLogin = { email, password };
    state.awaitingTwoFactor = true;
    twoFactorForm?.reset();
    if (twoFactorEmailDisplay) {
      twoFactorEmailDisplay.textContent = email;
    }
    setTwoFactorStatus(infoMessage || "Enter the code from your authenticator app.");
    toggleModalVisibility(twoFactorModal, true);
    twoFactorCodeInput?.focus();
  };

  const closeTwoFactorModal = () => {
    toggleModalVisibility(twoFactorModal, false);
    setTwoFactorStatus("");
    twoFactorForm?.reset();
    state.awaitingTwoFactor = false;
  };

  closeTwoFactorModalBtn?.addEventListener("click", closeTwoFactorModal);

  twoFactorModal?.addEventListener("click", (event) => {
    if (event.target === twoFactorModal) {
      closeTwoFactorModal();
    }
  });

  twoFactorForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const code = twoFactorCodeInput?.value.trim();

    if (!code) {
      setTwoFactorStatus("Enter the 6-digit code.", true);
      return;
    }

    setTwoFactorStatus("Verifying code...");
    if (state.pendingLogin.email && state.pendingLogin.password) {
      attemptLogin(state.pendingLogin.email, state.pendingLogin.password, code);
    }
  });

  const attemptLogin = async (email, password, twoFactorCode = "") => {
    state.pendingLogin = { email, password };
    try {
      const payload = { email, password };
      if (twoFactorCode) {
        payload.twoFactorToken = twoFactorCode;
      }

      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });

      const data = await res.json();

      if (res.ok) {
        window.location.href = "./dashboard.html";
        return;
      }

      if (data.requireTwoFactor) {
        openTwoFactorModal(email, password, data.message);
        return;
      }

      closeTwoFactorModal();
      alert(data.message || "Login failed");
    } catch (err) {
      console.error("Login error:", err);
      alert("Something went wrong");
    }
  };

  loginForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    attemptLogin(email, password);
  });

  // Email verification flow removed. Users can log in immediately after signup.
});
