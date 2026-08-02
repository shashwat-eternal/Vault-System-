import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { VaultFiles } from "../components/VaultFiles";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/", { replace: true });
  }

  if (!user) return null;

  return (
    <div className="dash-screen">
      <div className="dash-topbar">
        <div className="vault-mark">
          <span className="dot" />
          <strong>Vault</strong>
        </div>
        <button className="dash-logout" onClick={handleLogout}>
          Log out
        </button>
      </div>

      <div className="dash-content">
        <div className="dash-summary">
          <div className="stamp-ring">✓</div>
          <div>
            <h1>
              Access granted, <em>{user.name.split(" ")[0]}</em>
            </h1>
            <p>
              {user.email} · Member since {new Date(user.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>

        <VaultFiles />
      </div>
    </div>
  );
}
