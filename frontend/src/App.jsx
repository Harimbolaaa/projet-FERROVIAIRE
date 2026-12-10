import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import { ThemeProvider } from "./ThemeContext";
import { ToastProvider } from "./ToastContext";
import Login from "./pages/Login";
import PublicLayout from "./layouts/PublicLayout";
import Accueil from "./pages/public/Accueil";
import APropos from "./pages/public/APropos";
import Reserver from "./pages/public/Reserver";
import CaissierLayout from "./layouts/CaissierLayout";
import MarchandiseLayout from "./layouts/MarchandiseLayout";
import AdminLayout from "./layouts/AdminLayout";
import Saisie from "./pages/caissier/Saisie";
import Historique from "./pages/caissier/Historique";
import Reservations from "./pages/caissier/Reservations";
import Messages from "./pages/caissier/Messages";
import Bilan from "./pages/commun/Bilan";
import Parametres from "./pages/commun/Parametres";
import Clients from "./pages/commun/Clients";
import AdminDashboard from "./pages/admin/AdminDashboard";
import Utilisateurs from "./pages/admin/Utilisateurs";
import Departs from "./pages/admin/Departs";
import MarchandiseSaisie from "./pages/marchandise/Saisie";
import MarchandiseHistorique from "./pages/marchandise/Historique";
import MarchandiseBilan from "./pages/marchandise/Bilan";
import MarchandiseMessages from "./pages/marchandise/Messages";
import ParametreMarchandise from "./pages/admin/ParametreMarchandise";
import StatistiquesMarchandises from "./pages/admin/StatistiquesMarchandises";
import "./index.css";

function Protected({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<Accueil />} />
                <Route path="/a-propos" element={<APropos />} />
                <Route path="/reserver" element={<Reserver />} />
              </Route>
              <Route path="/login" element={<Login />} />
              <Route path="/caissier" element={<Protected role="caissier"><CaissierLayout /></Protected>}>
                <Route index element={<Navigate to="saisie" replace />} />
                <Route path="saisie" element={<Saisie />} />
                <Route path="reservations" element={<Reservations />} />
                <Route path="messages" element={<Messages />} />
                <Route path="clients" element={<Clients />} />
                <Route path="configuration" element={<Departs />} />
                <Route path="historique" element={<Historique />} />
                <Route path="bilan" element={<Bilan />} />
              </Route>
              <Route path="/marchandise" element={<Protected role="marchandise"><MarchandiseLayout /></Protected>}>
                <Route index element={<MarchandiseSaisie />} />
                <Route path="historique" element={<MarchandiseHistorique />} />
                <Route path="bilan" element={<MarchandiseBilan />} />
                <Route path="messages" element={<MarchandiseMessages />} />
              </Route>
              <Route path="/admin" element={<Protected role="admin"><AdminLayout /></Protected>}>
                <Route index element={<AdminDashboard />} />
                <Route path="bilan" element={<Bilan titre="Bilan voyageurs" admin />} />
                <Route path="messages" element={<Messages />} />
                <Route path="departs" element={<Navigate to="/admin/parametres?tab=departs" replace />} />
                <Route path="statistiques-marchandises" element={<StatistiquesMarchandises />} />
                <Route path="marchandises" element={<MarchandiseBilan titre="Bilan marchandises — Administration" parAgent complet />} />
                <Route path="parametres" element={<Parametres />} />
                <Route path="parametre-marchandise" element={<ParametreMarchandise />} />
                <Route path="utilisateurs" element={<Utilisateurs />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
