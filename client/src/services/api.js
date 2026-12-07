//updated so Without this change, the backend doesn't automatically receive their authentication token generated for each user [by -23101024]
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

// Automatically attaches the JWT token to API requests when the user is logged in.
api.interceptors.request.use((config) => { //Automatically runs before Axios sends an API reques [by - 23101024]
  const token = localStorage.getItem("token"); //Retrieves the JWT token stored after login [by- 23101024]

  if (token) {
    config.headers.Authorization = `Bearer ${token}`; //Attaches the token to the request so your backend can identify the authenticated use [by-23101024]
  }

  return config; //Allows Axios to continue sending the request. [by-2301024]
});

export default api;
