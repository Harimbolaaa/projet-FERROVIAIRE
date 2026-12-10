import { useOutletContext } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import InternalMessaging from "../../components/InternalMessaging";
import { MessageCircleIcon, UserIcon } from "../../components/Icons";

export default function MarchandiseMessages() {
  const { user } = useAuth();
  const outlet = useOutletContext() || {};
  const { lastEvent, reloadBadges, badges } = outlet;

  return (
    <div className="space-y-3.5">
      <div className="topbar">
        <h1 className="flex items-center gap-2">
          <MessageCircleIcon size={19} className="text-primary" /> Messagerie Marchandises & Équipe
        </h1>
        <div className="msg-cashier-profile">
          <UserIcon size={15} />
          <span>Profil actif : <strong>{user?.nom || user?.username}</strong></span>
        </div>
      </div>

      <InternalMessaging lastEvent={lastEvent} reloadBadges={reloadBadges} badges={badges} />
    </div>
  );
}
