const ADMIN_LOGIN_ENDPOINT = "/admin/login";

document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("form");
  const twoFactorInput = document.getElementById("adminTwoFactorCode");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value.trim();

    if (!email || !password) {
      alert("Please fill in both email and password.");
      return;
    }

    try {
      const twoFactorToken = twoFactorInput?.value.trim();
      const payload = { email, password };

      if (twoFactorToken) {
        payload.twoFactorToken = twoFactorToken;
      }

      const response = await fetch(ADMIN_LOGIN_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload), // Important if JWT is stored in cookies
      });

      const result = await response.json();

      if (!response.ok) {
        if (result.requireTwoFactor) {
          alert(result.message || "Enter the code from your authenticator app.");
          twoFactorInput?.focus();
        } else {
          alert(result.message || "Invalid credentials!");
        }
        return;
      }

      // Success
      alert("Login successful!");
      if (twoFactorInput) {
        twoFactorInput.value = "";
      }
      window.location.href = "./adminDashboard.html"; // change if needed
    } catch (error) {
      console.error("Login Error:", error);
      alert("Something went wrong. Try again later.");
    }
  });
});
