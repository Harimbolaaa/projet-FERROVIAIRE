import { useState } from "react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import { useAuth } from "../../AuthContext";
import StatusMessage from "../../components/StatusMessage";
import Pagination from "../../components/Pagination";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  UsersIcon,
  UserPlusIcon,
  EditIcon,
  SaveIcon,
  XIcon,
  PowerIcon,
  TrashIcon,
  ShieldIcon,
  EyeIcon,
  EyeOffIcon,
} from "../../components/Icons";

const VIDE = { username: "", nom: "", role: "caissier", password: "" };
const TOUT = {};
const LIMIT = 15;
const ROLES = [
  { key: "caissier", label: "Caissier" },
  { key: "marchandise", label: "Administrateur des marchandises" },
  { key: "admin", label: "Admin" },
];
const libelleRole = (role) => ROLES.find((r) => r.key === role)?.label || role;

// Gestion des comptes (admin).
export default function Utilisateurs() {
  const { user: moi } = useAuth();
  const liste = useApi("/users", TOUT);
  const users = liste.data || [];
  const [form, setForm] = useState(VIDE);
  const [editing, setEditing] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [page, setPage] = useState(1);
  const { status, succes, erreur, confirmer, fermer } = useStatus();

  const safePage = Math.min(page, Math.max(1, Math.ceil(users.length / LIMIT)));
  const pageUsers = users.slice((safePage - 1) * LIMIT, safePage * LIMIT);

  const vider = () => {
    setForm(VIDE);
    setEditing(null);
    setShowPassword(false);
  };

  const action = async (fn, message) => {
    try {
      await fn();
      succes(message);
      liste.reload();
      return true;
    } catch (err) {
      erreur(messageErreur(err, "L'opération a échoué."));
      return false;
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const ok = await action(
      () => (editing ? api.put("/users/" + editing, form) : api.post("/users", form)),
      editing ? "Compte modifié avec succès" : "Compte créé avec succès"
    );
    if (ok) vider();
  };

  const basculer = async (u) => {
    const ok = await confirmer({
      titre: u.actif ? "Désactiver le compte" : "Réactiver le compte",
      message: `${u.actif ? "Désactiver" : "Réactiver"} le compte « ${u.username} » ?`,
      ouiLabel: u.actif ? "Oui, désactiver" : "Oui, réactiver",
      nonLabel: "Non",
      type: u.actif ? "warning" : "success",
    });
    if (!ok) return;
    action(() => api.put("/users/" + u.id, { actif: !u.actif }), u.actif ? "Compte désactivé" : "Compte réactivé");
  };

  const supprimer = async (u) => {
    const ok = await confirmer({
      titre: "Supprimer le compte",
      message: `Supprimer définitivement le compte « ${u.username} » ?`,
      ouiLabel: "Oui, supprimer",
      nonLabel: "Non",
      type: "danger",
    });
    if (!ok) return;
    action(() => api.delete("/users/" + u.id), "Compte supprimé");
  };

  return (
    <div className="space-y-5">
      <div className="topbar">
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight">
          <UsersIcon size={22} className="text-primary" /> Utilisateurs
        </h1>
      </div>

      {liste.error && (
        <Card className="border-amber-500/40">
          <CardContent className="py-3 text-sm text-amber-600 dark:text-amber-400">{liste.error}</CardContent>
        </Card>
      )}

      <Card className={editing ? "border-primary/60 ring-2 ring-primary/20" : undefined}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            {editing ? <><EditIcon size={17} className="text-primary" /> Modifier le compte</> : <><UserPlusIcon size={17} className="text-primary" /> Nouveau compte</>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label>Identifiant</Label>
                <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoComplete="off" required />
              </div>
              <div className="space-y-1.5">
                <Label>Nom affiché</Label>
                <Input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder="Nom et prénom" />
              </div>
              <div className="space-y-1.5">
                <Label>Rôle</Label>
                <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  {ROLES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{editing ? "Nouveau mot de passe (vide = inchangé)" : "Mot de passe"}</Label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    minLength={4}
                    autoComplete="new-password"
                    required={!editing}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    title={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  >
                    {showPassword ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
                  </button>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" type="submit">
                {editing ? <><SaveIcon size={14} /> Enregistrer</> : <><UserPlusIcon size={14} /> Créer le compte</>}
              </Button>
              {editing && (
                <Button size="sm" variant="outline" type="button" onClick={vider}>
                  <XIcon size={14} /> Annuler
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldIcon size={17} className="text-primary" /> Comptes
          </CardTitle>
          <Badge variant="outline" className="tabular-nums">{users.length}</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Identifiant</TableHead>
                  <TableHead>Nom affiché</TableHead>
                  <TableHead>Rôle</TableHead>
                  <TableHead>Ventes / expéditions</TableHead>
                  <TableHead>État</TableHead>
                  <TableHead className="text-right"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageUsers.map((u) => (
                  <TableRow key={u.id} className={editing === u.id ? "bg-primary/10" : undefined}>
                    <TableCell className="font-semibold">
                      <span className="inline-flex items-center gap-2">
                        {u.username}
                        {u.id === moi?.id && <Badge variant="default">Vous</Badge>}
                      </span>
                    </TableCell>
                    <TableCell>{u.nom || "-"}</TableCell>
                    <TableCell>{libelleRole(u.role)}</TableCell>
                    <TableCell className="tabular-nums">{u.nb_ventes}</TableCell>
                    <TableCell>{u.actif ? <Badge variant="success">Actif</Badge> : <Badge variant="destructive">Désactivé</Badge>}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button size="xs" onClick={() => { setEditing(u.id); setForm({ username: u.username, nom: u.nom || "", role: u.role, password: "" }); setShowPassword(false); }}>
                          <EditIcon size={13} /> Modifier
                        </Button>
                        {u.id !== moi?.id && (
                          <>
                            <Button size="xs" variant="outline" onClick={() => basculer(u)}>
                              <PowerIcon size={13} /> {u.actif ? "Désactiver" : "Réactiver"}
                            </Button>
                            <Button size="xs" variant="destructive" onClick={() => supprimer(u)}>
                              <TrashIcon size={13} /> Suppr
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {users.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-muted-foreground">Aucun compte</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <Pagination page={safePage} limit={LIMIT} total={users.length} onChange={setPage} />
        </CardContent>
      </Card>

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
