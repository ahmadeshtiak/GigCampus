// Feature 3 API calls. Uses the project's shared axios instance: baseURL already ends in /api and the
// interceptor attaches the logged-in user's JWT, so the server knows which employer is calling.
import api from "../../services/api";

export class ApiError extends Error {
  constructor(message, errors = []) {
    super(message);
    this.errors = errors; // [{ field, message }]
  }
}

// Turns an axios error into an ApiError carrying the server's message and per-field errors.
const call = async (promise) => {
  try {
    return (await promise).data;
  } catch (err) {
    const data = err.response?.data;
    throw new ApiError(
      data?.message || (err.response ? "Request failed." : "Cannot reach the server. Check your connection and try again."),
      data?.errors || []
    );
  }
};

export const gigApi = {
  enhanceDescription: (body) => call(api.post("/gigs/enhance-description", body)),
  createGig: (body) => call(api.post("/gigs", body)),
  getEmployerGigs: () => call(api.get("/gigs/employer", { params: { limit: 50 } })),
  updateGigStatus: (id, status) => call(api.patch(`/gigs/${id}/status`, { status })),
};
