import { useState } from "react";
import { createRoot } from "react-dom/client";
import Auth from "./Auth";
import Events from "./Events";
import Bookings from "./Bookings";
import "./index.css";

function App() {
  const [session, setSession] = useState(() => sessionStorage.getItem("token") && { is_admin: sessionStorage.getItem("admin") === "true" });
  const [page, setPage] = useState("events");
  const [notice, setNotice] = useState("");

  function login({ token, is_admin }) {
    sessionStorage.setItem("token", token);
    sessionStorage.setItem("admin", is_admin);
    setSession({ is_admin });
  }
  function logout() {
    sessionStorage.clear();
    setSession(null);
    setNotice("");
  }
  if (!session) return <main className="p-4"><Auth onLogin={login} /></main>;
  const Page = page === "events" ? Events : Bookings;
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4">
      <nav className="flex flex-wrap items-center gap-4">
        <b className="mr-auto text-xl">TicketBox</b>
        <button className="link" onClick={() => setPage("events")}>Events</button>
        <button className="link" onClick={() => setPage("bookings")}>My Bookings</button>
        <button className="link" onClick={logout}>Log out</button>
      </nav>
      {notice && <p role="status" className="card">{notice}</p>}
      <Page isAdmin={session.is_admin} notify={setNotice} />
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
