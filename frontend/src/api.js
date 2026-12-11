export async function api(path, { method = "GET", body } = {}) {
  const token = sessionStorage.getItem("token");
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;
  if (res.status === 401 && token) {
    sessionStorage.clear();
    if (typeof window !== "undefined" && window.location?.reload) {
      window.location.reload();
    }
  }
  const { detail } = data;
  throw new Error(
    Array.isArray(detail)
      ? detail.map((d) => `${d.loc?.at(-1) || "field"}: ${d.msg}`).join(", ")
      : detail || "Server error. Is the backend running?"
  );
}
