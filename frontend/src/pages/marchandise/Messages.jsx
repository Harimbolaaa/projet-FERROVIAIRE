import { useOutletContext, useSearchParams } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import InternalMessaging from "../../components/InternalMessaging";
import { MessageCircleIcon, UserIcon } from "../../components/Icons";

export default function MarchandiseMessages() {
  const { user } = useAuth();
  const outlet = useOutletContext() || {};
  const { lastEvent, reloadBadges, badges, setActiveMessageCanal } = outlet;
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get("tab");
  const activeCanal = rawTab === "groupe" ? "groupe" : "marchandise";

  const handleCanalChange = (next) => {
    if (next === "marchandise") {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: next }, { replace: true });
    }
  };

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

      <InternalMessaging
        canal={activeCanal}
        onCanalChange={handleCanalChange}
        lastEvent={lastEvent}
        reloadBadges={reloadBadges}
        badges={badges}
        setActiveMessageCanal={setActiveMessageCanal}
      />
    </div>
  );
}
