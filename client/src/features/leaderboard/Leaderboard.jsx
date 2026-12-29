// 23101106-University Leaderboard — the public University Talent Analytics page.
// It is registered as a route in four places in client/src/App.jsx (signed out, student,
// employer, admin) so anybody can open /leaderboard.
// One GET to /api/leaderboard fills the whole table; the server does all the ranking.
import { useEffect, useState } from "react";
import { Award, Medal, RefreshCw } from "lucide-react";
import api from "../../services/api";
import "./leaderboard.css";

const money = (amount) => `৳${Number(amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;

export default function Leaderboard() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // 23101106-University Leaderboard: the ONLY data fetch of the page.
  useEffect(() => {
    api.get("/leaderboard")
      .then(({ data }) => setRows(data.leaderboard))
      .catch((requestError) => setError(requestError.response?.data?.message || "Could not load university rankings."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page leaderboard-page">
      <div className="page-heading">
        <div><p className="eyebrow">Campus impact</p><h1>University talent leaderboard</h1></div>
        <Award size={28} color="#6d62dc" />
      </div>
      <p className="leaderboard-intro">Bangladeshi universities ranked by recorded student earnings and ratings. Rankings use employer-reported BDT payment releases and public student aggregates.</p>
      {error && <p className="leaderboard-error" role="alert">{error}</p>}
      {loading ? <div className="leaderboard-empty"><RefreshCw className="spin" /> Loading rankings…</div>
        : rows.length === 0 ? <div className="leaderboard-empty">No university activity to rank yet. Rankings will appear as students earn on GigCampus.</div>
          : <div className="leaderboard-table-wrap">
            <table className="leaderboard-table">
              {/* 23101106-University Leaderboard: table headers. Add a column by adding a <th>
                  here, then a matching <td> in the map below — and compute it in
                  server/controllers/leaderboardController.js. */}
              <thead><tr><th>Rank</th><th>University</th><th>Student earnings</th><th>Average rating</th><th>Active students</th></tr></thead>
              <tbody>{rows.map((row) => (
                <tr key={row.university}>
                  <td><span className={`leaderboard-rank rank-${row.rank}`}><Medal size={16} /> {row.rank}</span></td>
                  <th scope="row">{row.university}</th>
                  <td>{money(row.totalEarnings)}</td>
                  <td>{row.averageRating ? `${row.averageRating.toFixed(1)} / 5` : "—"}</td>
                  <td>{row.activeStudents.toLocaleString()}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>}
      <p className="leaderboard-footnote">Only non-banned student accounts and recorded milestone releases are included. Ratings are averaged from completed hires.</p>
    </div>
  );
}
