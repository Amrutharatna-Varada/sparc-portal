import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase";

export default function Header({ title, right }) {
  return (
    <div className="header">

      <div className="brand">
        <img src="/logo-sp.jpeg" alt="SP Logo" className="logo-img" />
        <span>SP Portal</span>
      </div>

      <h3 className="page-title">{title}</h3>

      <div className="header-actions">
        {right}
        <button className="btn" onClick={() => signOut(auth)}>
          Logout
        </button>
      </div>

    </div>
  );
}