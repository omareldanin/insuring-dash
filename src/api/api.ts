import axios from "axios";
// import toast from "react-hot-toast";

export const baseURL = (
  import.meta.env.VITE_API_BASE_URL || "https://api.bfibrokerage.com/"
).replace(/\/?$/, "/");
// export const baseURL = "http://localhost:3000/";

export interface APIError {
  message: string;
  status: string;
}

export const api = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use(
  async (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  async (error) => {
    return Promise.reject(error);
  },
);
