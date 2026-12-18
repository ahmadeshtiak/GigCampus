import { LogOut, UserRound } from "lucide-react";
import { Link } from "react-router-dom";

export default function AccountActions({ user, profilePath, onLogout }) {
  return (
    <div className="account-actions">
      <Link to={profilePath} className="account-profile-link" title="Open profile">
        {user?.profile?.avatarUrl
          ? <img src={user.profile.avatarUrl} alt="" />
          : <span className="account-avatar">{user?.name?.charAt(0).toUpperCase() || <UserRound size={15} />}</span>}
        <span>Profile</span>
      </Link>
      <button type="button" className="account-logout" onClick={onLogout} title="Log out">
        <LogOut size={16} /><span>Log out</span>
      </button>
    </div>
  );
}
