import { useState } from "react";
import { useRouter } from "next/router";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth, db, isFirebaseConfigured } from "../lib/firebase";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { Eye, EyeOff } from "lucide-react";

function getAuthErrorMessage(err) {
  switch (err?.code) {
    case "auth/invalid-email":
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Invalid email or password";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    case "auth/unauthorized-domain":
      return "This website is not authorized for login. Add the deployed domain in Firebase Authentication settings.";
    case "auth/invalid-api-key":
    case "auth/api-key-not-valid":
      return "Login is not configured correctly for this deployment.";
    default:
      return "Unable to sign in right now. Please try again.";
  }
}

function getProfileErrorMessage(err) {
  if (
    err?.code === "permission-denied" ||
    err?.code === "firestore/permission-denied"
  ) {
    return "Login succeeded, but your account profile cannot be accessed. Check the Firestore rules.";
  }

  if (err?.code === "unavailable") {
    return "Your account was authenticated, but the profile service is unavailable. Try again.";
  }

  return "Your account was authenticated, but its SP Portal profile could not be loaded.";
}

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [showPopup, setShowPopup] = useState(false);

  const showError = (msg) => {
    setError(msg);
    setShowPopup(true);

    setTimeout(() => {
      setShowPopup(false);
    }, 3000);
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      showError("Please enter email and password");
      return;
    }

    if (!isFirebaseConfigured || !auth || !db) {
      console.error("Firebase login is unavailable because the client config is missing.");
      showError("Login is not configured correctly for this deployment.");
      return;
    }

    setLoading(true);

    try {
      let userCred;

      try {
        userCred = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
      } catch (err) {
        console.error("Firebase sign-in failed:", err?.code || err);
        showError(getAuthErrorMessage(err));
        return;
      }

      let userDoc;

      try {
        const profileQuery = query(
          collection(db, "users"),
          where("email", "==", userCred.user.email)
        );
        const profileSnapshot = await getDocs(profileQuery);

        if (!profileSnapshot.empty) {
          userDoc = profileSnapshot.docs[0];
        } else {
          // Support deployments where the document ID is the Firebase UID.
          userDoc = await getDoc(doc(db, "users", userCred.user.uid));
        }
      } catch (err) {
        console.error("Firebase profile lookup failed:", err?.code || err);
        showError(getProfileErrorMessage(err));
        return;
      }

      if (!userDoc.exists()) {
        showError("No SP Portal profile is linked to this account.");
        return;
      }

      const data = userDoc.data();

      if (data.role === "admin") {
        router.push("/admin");
        return;
      }

      if (!data.projectId) {
        showError("Your account does not have a project assigned.");
        return;
      }

      router.push(`/dashboard/${data.projectId}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      {showPopup && <div className="error-popup">{error}</div>}
      <form className="login-card" onSubmit={handleLogin}>
        <div className="login-header">
          <div className="brand-row">
            <div className="logo-wrapper">
              <img src="/logo-sp.jpeg" className="logo-img" alt="SP Portal" />
            </div>
            <h1 className="brand-title">SP Portal</h1>
          </div>

          <p className="login-sub">Access your project dashboard</p>
        </div>

        <input
          type="email"
          placeholder="Email"
          className="input"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <div className="password-wrapper">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            className="input"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button
            type="button"
            className="eye-icon"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
          </button>
        </div>

        <button className="login-btn" type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Login"}
        </button>
      </form>
    </div>
  );
}
