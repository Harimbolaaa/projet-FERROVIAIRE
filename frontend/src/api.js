import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  headers: {
    "Accept-Language": "fr-FR,fr;q=0.9",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});

// Session expirée ou compte désactivé : on vide la session et on revient à la page
// de connexion, au lieu de laisser des pages vides.
api.interceptors.response.use(
  (response) => response,
  (err) => {
    const estLogin = err.config?.url?.includes("/auth/login");
    if (err.response?.status === 401 && !estLogin) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      sessionStorage.setItem("loginMessage", err.response.data?.error || "Session expirée, reconnectez-vous.");
      window.location.assign("/login");
    }
    return Promise.reject(err);
  }
);

// Message à afficher pour une erreur d'appel API : celui du serveur s'il existe.
export function messageErreur(err, defaut = "Une erreur est survenue.") {
  if (!err.response) return "Serveur injoignable. Vérifiez que le backend est démarré.";
  return err.response.data?.error || err.response.data?.message || defaut;
}

export default api;
