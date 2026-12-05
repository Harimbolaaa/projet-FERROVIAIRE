import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import { ThemeProvider } from "./ThemeContext";
import Login from "./pages/Login";
import CaissierLayout from "./layouts/CaissierLayout";
import MarchandiseLayout from "./layouts/MarchandiseLayout";
import AdminLayout from "./layouts/AdminLayout";
import Saisie from "./pages/caissier/Saisie";
import Historique from "./pages/caissier/Historique";
import Bilan from "./pages/commun/Bilan";
import Parametres from "./pages/commun/Parametres";
import AdminDashboard from "./pages/admin/AdminDashboard";
import Utilisateurs from "./pages/admin/Utilisateurs";
import MarchandiseSaisie from "./pages/marchandise/Saisie";
import MarchandiseHistorique from "./pages/marchandise/Historique";
import MarchandiseBilan from "./pages/marchandise/Bilan";
import ParametreMarchandise from "./pages/admin/ParametreMarchandise";
import StatistiquesMarchandises from "./pages/admin/StatistiquesMarchandises";
import "./index.css";

function Protected({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/caissier" element={<Protected role="caissier"><CaissierLayout /></Protected>}>
              <Route index element={<Navigate to="saisie" replace />} />
              <Route path="saisie" element={<Saisie />} />
              <Route path="historique" element={<Historique />} />
              <Route path="bilan" element={<Bilan />} />
            </Route>
            <Route path="/marchandise" element={<Protected role="marchandise"><MarchandiseLayout /></Protected>}>
              <Route index element={<MarchandiseSaisie />} />
              <Route path="historique" element={<MarchandiseHistorique />} />
              <Route path="bilan" element={<MarchandiseBilan />} />
            </Route>
            <Route path="/admin" element={<Protected role="admin"><AdminLayout /></Protected>}>
              <Route index element={<AdminDashboard />} />
              <Route path="bilan" element={<Bilan titre="Bilan voyageurs" admin />} />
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
    </ThemeProvider>
  );
}
