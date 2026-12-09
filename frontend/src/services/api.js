const API_BASE = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options);
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = await response.json();
      message = payload.detail || payload.message || message;
    } catch {
      // keep status message
    }
    throw new Error(message);
  }
  return response.json();
}

export function resolveMediaUrl(url) {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${API_BASE}${url}`;
}

export const api = {
  getHealth: () => request("/api/health"),
  getStats: () => request("/api/stats"),

  listItems: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const query = qs.toString();
    return request(`/api/items${query ? `?${query}` : ""}`);
  },

  createItem: (formData) =>
    request("/api/items", {
      method: "POST",
      body: formData,
    }),

  analyzeItemImage: (imageFile, notes = "") => {
    const formData = new FormData();
    formData.append("image", imageFile);
    formData.append("notes", notes);
    return request("/api/items/analyze-image", {
      method: "POST",
      body: formData,
    });
  },

  updateItemStatus: (itemId, status) =>
    request(`/api/items/${itemId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }),

  listMatches: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    const query = qs.toString();
    return request(`/api/matches${query ? `?${query}` : ""}`);
  },

  recomputeMatches: (itemId) =>
    request(`/api/matches/recompute/${itemId}`, { method: "POST" }),

  verifyMatchWithGemini: (matchId) =>
    request(`/api/matches/${matchId}/verify-with-gemini`, { method: "POST" }),

  listClaims: (claimantEmail) => {
    const qs = claimantEmail ? `?claimant_email=${encodeURIComponent(claimantEmail)}` : "";
    return request(`/api/claims${qs}`);
  },

  createClaim: (payload) =>
    request("/api/claims", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  updateClaim: (claimId, payload) =>
    request(`/api/claims/${claimId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
};

