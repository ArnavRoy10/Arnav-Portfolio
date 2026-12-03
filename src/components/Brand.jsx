import { Link } from "react-router-dom";
import { useSite } from "../lib/site-context.jsx";

export default function Brand({ subtitle = "Portfolio / 2026" }) {
  const { profile } = useSite();

  return (
    <Link to="/" className="brand">
            <span className="brand__mark">
        {profile?.avatar ? <img src={profile.avatar} alt="" /> : profile?.initials || "AR"}
      </span>
      <span className="brand__text">
        <strong>{profile?.name || "Arnav Roy"}</strong>
        <span className="mono">{subtitle}</span>
      </span>
    </Link>
  );
}
