// export const BASE_URL = "enter IP here:5000";

export const showNetworkInfo = () => {
  console.log(`🌐 Connected to SmartCart backend at: ${BASE_URL}`);
};


export const login = async (email, password) => {
  try {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    return await res.json();
  } catch (err) {
    console.error("Login error:", err);
    return { message: "Network error" };
  }
};


export const getPairingCode = async (token) => {
  try {
    const res = await fetch(`${BASE_URL}/device/pair/code`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });
    return await res.json();
  } catch (err) {
    console.error("Pairing error:", err);
    return { message: "Network error" };
  }
};
