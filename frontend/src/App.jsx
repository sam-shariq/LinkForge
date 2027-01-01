import React, { useEffect, useMemo, useState } from "react";
import {
  Routes,
  Route,
  Navigate,
  Link,
  useNavigate,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  FileWarning,
  Globe,
  Link2,
  LogOut,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  Users,
  X,
  Menu,
} from "lucide-react";

const API = "";
async function request(path, { method = "GET", body, token } = {}) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!r.ok) {
    let e = {};
    try {
      e = await r.json();
    } catch {}
    throw new Error(e.message || `Request failed (${r.status})`);
  }
  if (r.headers.get("content-type")?.includes("image/")) return r.blob();
  return r.json();
}
const readSession = () => {
  try {
    return JSON.parse(localStorage.getItem("lf_session"));
  } catch {
    return null;
  }
};
function App() {
  const [session, setSession] = useState(readSession);
  const login = (data) => {
    const s = { token: data.token, user: data.user };
    localStorage.setItem("lf_session", JSON.stringify(s));
    setSession(s);
  };
  const logout = () => {
    localStorage.removeItem("lf_session");
    setSession(null);
  };
  return (
    <Routes>
      <Route
        path="/login"
        element={
          session ? (
            <Navigate to="/dashboard" />
          ) : (
            <AuthPage mode="login" onAuth={login} />
          )
        }
      />
      <Route
        path="/register"
        element={
          session ? (
            <Navigate to="/dashboard" />
          ) : (
            <AuthPage mode="register" onAuth={login} />
          )
        }
      />
      <Route path="/preview/:shortCode" element={<PublicPreviewPage />} />
      <Route
        path="/*"
        element={
          session ? (
            <Shell session={session} logout={logout} />
          ) : (
            <Navigate to="/login" />
          )
        }
      />
    </Routes>
  );
}
function AuthPage({ mode, onAuth }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    nav = useNavigate();
  const register = mode === "register";
  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const x = await request(`/api/auth/${register ? "register" : "login"}`, {
        method: "POST",
        body: form,
      });
      onAuth(x.data);
      nav("/dashboard");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-wrap">
      <section className="auth-card">
        <div className="brand">
          <span className="brand-mark">
            <Link2 size={20} />
          </span>
          <span>LinkForge</span>
        </div>
        <p className="eyebrow">LINK MANAGEMENT, MADE CLEAR</p>
        <h1>{register ? "Create your account" : "Welcome back"}</h1>
        <p className="subtle">
          {register
            ? "Create, organise and monitor your short links."
            : "Sign in to manage your links and view performance."}
        </p>
        <form onSubmit={submit} className="form-stack">
          {register && (
            <Field label="Full name">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your name"
              />
            </Field>
          )}
          <Field label="Email address">
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
            />
          </Field>
          <Field label="Password">
            <input
              required
              type="password"
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="At least 8 characters"
            />
          </Field>
          {error && <div className="alert error">{error}</div>}
          <button className="btn primary full" disabled={busy}>
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">
          {register ? "Already have an account?" : "New to LinkForge?"}{" "}
          <Link to={register ? "/login" : "/register"}>
            {register ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
      <div className="auth-foot">
        A considered way to manage every destination.
      </div>
    </main>
  );
}
function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Shell({ session, logout }) {
  const loc = useLocation(),
    [mobile, setMobile] = useState(false);
  const admin = session.user.role === "admin";
  const items = [
    { to: "/dashboard", label: "Overview", icon: Activity },
    { to: "/links", label: "My links", icon: Link2 },
    { to: "/public-links", label: "Public Links", icon: Globe },
    { to: "/analytics", label: "Analytics", icon: BarChart3 },
    ...(admin ? [{ to: "/admin", label: "Administration", icon: Shield }] : []),
  ];
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <Link to="/dashboard" className="brand">
          <span className="brand-mark">
            <Link2 size={20} />
          </span>
          LinkForge
        </Link>
        <div className="side-label">WORKSPACE</div>
        <nav>
          {items.map((i) => (
            <Link
              onClick={() => setMobile(false)}
              className={loc.pathname === i.to ? "nav-item active" : "nav-item"}
              to={i.to}
              key={i.to}
            >
              <i.icon size={17} />
              {i.label}
            </Link>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="user-chip">
            <div className="avatar">
              {session.user.name?.[0]?.toUpperCase() || "U"}
            </div>
            <div className="user-meta">
              <b>{session.user.name}</b>
              <small>{session.user.email}</small>
            </div>
          </div>
          <button className="nav-item logout" onClick={logout}>
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <button
            className="icon-btn mobile-menu"
            onClick={() => setMobile(!mobile)}
          >
            <Menu size={19} />
          </button>
          <span className="crumb">
            Workspace <span>/</span>{" "}
            {items.find((i) => i.to === loc.pathname)?.label ||
              "Administration"}
          </span>
          <div className="top-right">
            <span className="status-dot" />
            All systems operational
          </div>
        </header>
        <main className="page">
          <Routes>
            <Route
              path="/dashboard"
              element={<Dashboard session={session} />}
            />
            <Route path="/links" element={<LinksPage session={session} />} />
            <Route
              path="/public-links"
              element={<PublicLinksPage session={session} />}
            />
            <Route
              path="/analytics"
              element={<Analytics session={session} />}
            />
            <Route
              path="/admin"
              element={
                admin ? (
                  <Admin session={session} />
                ) : (
                  <Navigate to="/dashboard" />
                )
              }
            />
            <Route path="*" element={<Navigate to="/dashboard" />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
function PageTitle({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="subtle">{description}</p>
      </div>
      {action}
    </div>
  );
}
function Dashboard({ session }) {
  const [urls, setUrls] = useState([]),
    [stats, setStats] = useState([]),
    [loading, setLoading] = useState(true),
    [show, setShow] = useState(false),
    [error, setError] = useState("");
  async function load() {
    try {
      const [a, b] = await Promise.all([
        request("/api/urls", { token: session.token }),
        request("/api/urls/analytics", { token: session.token }),
      ]);
      setUrls(a.data || []);
      setStats(b.data || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  const clicks = stats.reduce((n, x) => n + Number(x.totalClicks || 0), 0);
  return (
    <>
      <PageTitle
        eyebrow="OVERVIEW"
        title={`Good to see you, ${session.user.name?.split(" ")[0] || "there"}.`}
        description="Here's what's happening with your links."
        action={
          <button className="btn primary" onClick={() => setShow(true)}>
            <Plus size={16} /> Create link
          </button>
        }
      />
      {error && <div className="alert error">{error}</div>}
      <div className="stat-grid">
        <Stat label="Total links" value={urls.length} icon={Link2} />
        <Stat
          label="Total clicks"
          value={clicks.toLocaleString()}
          icon={Activity}
        />
        <Stat
          label="Average clicks / link"
          value={urls.length ? (clicks / urls.length).toFixed(1) : "0.0"}
          icon={BarChart3}
        />
      </div>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Recent links</h2>
            <p className="subtle">Your recently created short URLs</p>
          </div>
          <Link className="text-link" to="/links">
            View all <ArrowUpRight size={15} />
          </Link>
        </div>
        {loading ? (
          <div className="empty">Loading links…</div>
        ) : urls.length ? (
          <UrlTable urls={urls.slice(0, 5)} session={session} onChange={load} />
        ) : (
          <Empty
            title="No links yet"
            text="Create your first short link to get started."
            action={() => setShow(true)}
          />
        )}
      </section>
      {show && (
        <CreateModal
          session={session}
          close={() => setShow(false)}
          done={() => {
            setShow(false);
            load();
          }}
        />
      )}
    </>
  );
}
function Stat({ label, value, icon: Icon }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <Icon size={17} />
      </div>
      <strong>{value}</strong>
      <small>Across your workspace</small>
    </div>
  );
}
function Empty({ title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Link2 size={21} />
      </div>
      <b>{title}</b>
      <p>{text}</p>
      {action && (
        <button className="btn secondary" onClick={action}>
          Create a link
        </button>
      )}
    </div>
  );
}

function filterAndSortUrls(urls, query, sort) {
  const filtered = urls.filter((url) =>
    `${url.shortCode || ""} ${url.originalUrl || ""}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  return [...filtered].sort((a, b) => {
    const dateA = new Date(a.createdAt || 0).getTime();
    const dateB = new Date(b.createdAt || 0).getTime();

    return sort === "oldest" ? dateA - dateB : dateB - dateA;
  });
}

function LinkSectionControls({ query, setQuery, sort, setSort, count }) {
  return (
    <div className="toolbar">
      <div className="searchbox">
        <Search size={16} />
        <input
          placeholder="Search short code or destination..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <select
        className="sort-select"
        value={sort}
        onChange={(e) => setSort(e.target.value)}
      >
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
      </select>

      <span className="count">{count} links</span>
    </div>
  );
}

function LinksPage({ session }) {
  const [urls, setUrls] = useState([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [expanded, setExpanded] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    try {
      setError("");
      const result = await request("/api/urls", { token: session.token });
      setUrls(result.data || []);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filteredUrls = filterAndSortUrls(urls, query, sort);

  return (
    <>
      <PageTitle
        eyebrow="WORKSPACE"
        title="My links"
        description="Create and manage your shortened URLs."
        action={
          <button className="btn primary" onClick={() => setShow(true)}>
            <Plus size={16} /> Create link
          </button>
        }
      />

      {error && <div className="alert error">{error}</div>}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>My Links</h2>
            <p className="subtle">Links created and managed by you.</p>
          </div>
          <span className="count">{urls.length} links</span>
        </div>

        <LinkSectionControls
          query={query}
          setQuery={setQuery}
          sort={sort}
          setSort={setSort}
          count={filteredUrls.length}
        />

        {filteredUrls.length ? (
          <>
            <UrlTable
              urls={expanded ? filteredUrls : filteredUrls.slice(0, 5)}
              session={session}
              onChange={load}
            />
            {filteredUrls.length > 5 && (
              <button
                className="btn secondary"
                onClick={() => setExpanded(!expanded)}
              >
                {expanded
                  ? "Show less"
                  : `Show all ${filteredUrls.length} links`}
                <ChevronDown
                  size={15}
                  style={{ transform: expanded ? "rotate(180deg)" : "none" }}
                />
              </button>
            )}
          </>
        ) : (
          <Empty
            title="No links found"
            text={
              query
                ? "No links match your search."
                : "Your created links will appear here."
            }
          />
        )}
      </section>

      {show && (
        <CreateModal
          session={session}
          close={() => setShow(false)}
          done={() => {
            setShow(false);
            load();
          }}
        />
      )}
    </>
  );
}

function PublicLinksPage({ session }) {
  const isAdmin = session.user.role === "admin";
  const [urls, setUrls] = useState([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    try {
      setError("");
      if (isAdmin) {
        const result = await request("/api/admin/urls", {
          token: session.token,
        });
        setUrls(
          (result.data || []).filter(
            (url) => url.isPublic && url.status === "Active",
          ),
        );
      } else {
        const result = await request("/api/urls/public", {
          token: session.token,
        });
        setUrls(result.data || []);
      }
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, [session.token, isAdmin]);

  const filteredUrls = filterAndSortUrls(urls, query, sort);

  return (
    <>
      <PageTitle
        eyebrow="DISCOVER"
        title="Public Links"
        description={
          isAdmin
            ? "Browse all active public links shared across LinkForge."
            : "Explore public links created by other LinkForge users."
        }
      />
      {error && <div className="alert error">{error}</div>}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Public Links</h2>
            <p className="subtle">
              {isAdmin
                ? "All active public links across the platform."
                : "Links shared publicly by other users."}
            </p>
          </div>
          <span className="count">{urls.length} links</span>
        </div>

        <LinkSectionControls
          query={query}
          setQuery={setQuery}
          sort={sort}
          setSort={setSort}
          count={filteredUrls.length}
        />

        {filteredUrls.length ? (
          <>
            <UrlTable
              urls={expanded ? filteredUrls : filteredUrls.slice(0, 5)}
              session={session}
              onChange={load}
              editable={false}
              showCreator={true}
            />
            {filteredUrls.length > 5 && (
              <button
                className="btn secondary"
                onClick={() => setExpanded(!expanded)}
              >
                {expanded
                  ? "Show less"
                  : `Show all ${filteredUrls.length} links`}
                <ChevronDown
                  size={15}
                  style={{ transform: expanded ? "rotate(180deg)" : "none" }}
                />
              </button>
            )}
          </>
        ) : (
          <Empty
            title="No public links found"
            text={
              query
                ? "No public links match your search."
                : "Public links shared by users will appear here."
            }
          />
        )}
      </section>
    </>
  );
}

function UrlTable({
  urls,
  session,
  onChange,
  editable = true,
  showCreator = false,
}) {
  const [notice, setNotice] = useState("");
  async function del(id) {
    if (!confirm("Delete this link? Its click history will also be removed."))
      return;
    try {
      await request(`/api/urls/${id}`, {
        method: "DELETE",
        token: session.token,
      });
      onChange();
    } catch (e) {
      setNotice(e.message);
    }
  }
  async function edit(u) {
    const v = prompt("Enter the new destination URL:", u.originalUrl);
    if (v === null) return;
    try {
      await request(`/api/urls/${u.id}`, {
        method: "PUT",
        token: session.token,
        body: { originalUrl: v },
      });
      onChange();
    } catch (e) {
      setNotice(e.message);
    }
  }
  async function qr(u) {
    try {
      const blob = await request(`/api/urls/${u.id}/qr`, {
        token: session.token,
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `linkforge-qr-${u.shortCode}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setNotice(e.message);
    }
  }
  return (
    <>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>SHORT LINK</th>
              <th>DESTINATION</th>
              {showCreator && <th>CREATED BY</th>}
              <th>CREATED</th>
              <th>EXPIRES</th>
              <th>VISIBILITY</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {urls.map((u) => (
              <tr key={u.id}>
                <td>
                  <a
                    className="short-link"
                    href={
                      u.shortUrl || `${window.location.origin}/${u.shortCode}`
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    {u.shortCode}
                    <ExternalLink size={12} />
                  </a>
                </td>
                <td className="destination" title={u.originalUrl}>
                  {u.originalUrl}
                </td>
                {showCreator && <td>{u.createdBy || "Unknown"}</td>}
                <td>
                  {u.createdAt
                    ? new Date(u.createdAt).toLocaleDateString()
                    : "—"}
                </td>
                <td>
                  {u.expiresAt
                    ? new Date(u.expiresAt).toLocaleDateString()
                    : "Never"}
                </td>
                <td>
                  <span className={`pill ${u.isPublic ? "reviewed" : ""}`}>
                    {u.isPublic ? "Public" : "Private"}
                  </span>
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      title="Report link"
                      className="icon-btn"
                      onClick={() =>
                        window.open(
                          `/preview/${encodeURIComponent(u.shortCode)}`,
                          "_blank",
                          "noopener,noreferrer",
                        )
                      }
                    >
                      <FileWarning size={15} />
                    </button>

                    <button
                      title="Copy short link"
                      className="icon-btn"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          u.shortUrl ||
                            `${window.location.origin}/${u.shortCode}`,
                        );
                        setNotice("Short link copied.");
                      }}
                    >
                      <Copy size={15} />
                    </button>

                    {editable && (
                      <button
                        title="Download QR code"
                        className="icon-btn"
                        onClick={() => qr(u)}
                      >
                        <span className="qr-glyph">QR</span>
                      </button>
                    )}
                    {editable && (
                      <>
                        <button
                          title="Edit destination"
                          className="icon-btn"
                          onClick={() => edit(u)}
                        >
                          <Settings size={15} />
                        </button>

                        <button
                          title="Delete link"
                          className="icon-btn danger"
                          onClick={() => del(u.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {notice && (
        <div className="inline-notice" onClick={() => setNotice("")}>
          {notice} <X size={13} />
        </div>
      )}
    </>
  );
}
function CreateModal({ session, close, done }) {
  const [form, setForm] = useState({
      originalUrl: "",
      customAlias: "",
      expiresAt: "",
      isPublic: true,
    }),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await request("/api/urls", {
        method: "POST",
        token: session.token,
        body: {
          originalUrl: form.originalUrl,
          isPublic: form.isPublic,
          ...(form.customAlias ? { customAlias: form.customAlias } : {}),
          ...(form.expiresAt
            ? { expiresAt: new Date(form.expiresAt).toISOString() }
            : {}),
        },
      });
      done();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Create a short link" close={close}>
      <form className="form-stack" onSubmit={submit}>
        <Field label="Destination URL">
          <input
            required
            type="url"
            placeholder="https://example.com/your-page"
            value={form.originalUrl}
            onChange={(e) => setForm({ ...form, originalUrl: e.target.value })}
          />
        </Field>
        <Field label="Custom alias (optional)">
          <input
            placeholder="my-custom-link"
            value={form.customAlias}
            onChange={(e) => setForm({ ...form, customAlias: e.target.value })}
          />
          <small className="hint">
            3–20 letters, numbers, hyphens or underscores.
          </small>
        </Field>
        <Field label="Expiration (optional)">
          <input
            type="datetime-local"
            value={form.expiresAt}
            onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
          />
        </Field>
        <Field label="Link visibility">
          <select
            value={String(form.isPublic)}
            onChange={(e) =>
              setForm({
                ...form,
                isPublic: e.target.value === "true",
              })
            }
          >
            <option value="true">Public — visible to other users</option>
            <option value="false">
              Private — only visible to me and admins
            </option>
          </select>
        </Field>
        {error && <div className="alert error">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={close}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? "Creating…" : "Create link"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function Modal({ title, close, children }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section className="modal">
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
function Analytics({ session }) {
  const [data, setData] = useState([]),
    [error, setError] = useState("");
  useEffect(() => {
    request("/api/urls/analytics", { token: session.token })
      .then((x) => setData(x.data || []))
      .catch((e) => setError(e.message));
  }, []);
  const total = data.reduce((n, x) => n + Number(x.totalClicks || 0), 0),
    max = Math.max(1, ...data.map((x) => Number(x.totalClicks || 0)));
  return (
    <>
      <PageTitle
        eyebrow="PERFORMANCE"
        title="Analytics"
        description="Understand how your short links are performing."
      />
      <div className="stat-grid">
        <Stat label="Tracked links" value={data.length} icon={Link2} />
        <Stat
          label="Total clicks"
          value={total.toLocaleString()}
          icon={Activity}
        />
        <Stat
          label="Top link clicks"
          value={Math.max(
            0,
            ...data.map((x) => Number(x.totalClicks || 0)),
          ).toLocaleString()}
          icon={BarChart3}
        />
      </div>
      {error && <div className="alert error">{error}</div>}
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Clicks by link</h2>
            <p className="subtle">Lifetime click totals</p>
          </div>
        </div>
        {data.length ? (
          <div className="bars">
            {[...data]
              .sort((a, b) => Number(b.totalClicks) - Number(a.totalClicks))
              .map((x) => (
                <div className="bar-row" key={x.id}>
                  <div className="bar-label">
                    <b>{x.shortCode}</b>
                    <span>{Number(x.totalClicks).toLocaleString()} clicks</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${(Number(x.totalClicks) / max) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <Empty
            title="No analytics yet"
            text="Click data will appear here when people visit your short links."
          />
        )}
      </section>
    </>
  );
}

function Admin({ session }) {
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [urls, setUrls] = useState([]);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState("");
  const [busyReport, setBusyReport] = useState(null);
  const [urlQuery, setUrlQuery] = useState("");
  const [urlSort, setUrlSort] = useState("newest");
  const [urlsExpanded, setUrlsExpanded] = useState(false);

  async function load() {
    try {
      setError("");

      const [a, b, c, d] = await Promise.all(
        ["analytics", "users", "urls", "reports"].map((p) =>
          request(`/api/admin/${p}`, { token: session.token }),
        ),
      );

      setStats(a.data || {});
      setUsers(b.data || []);
      setUrls(c.data || []);
      setReports(d.data || []);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filteredPlatformUrls = filterAndSortUrls(urls, urlQuery, urlSort);

  async function moderate(id, action) {
    const messages = {
      reviewed: "Mark this report as reviewed?",
      dismissed: "Dismiss this report?",
      block:
        "Block this short URL? Anyone visiting it will be prevented from redirecting.",
    };

    if (!window.confirm(messages[action])) return;

    try {
      setBusyReport(id);
      setError("");

      await request(`/api/admin/reports/${id}`, {
        method: "PATCH",
        token: session.token,
        body: { action },
      });

      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyReport(null);
    }
  }

  return (
    <>
      <PageTitle
        eyebrow="ADMINISTRATION"
        title="Platform overview"
        description="Monitor LinkForge activity and review reported links."
      />

      <div className="stat-grid">
        <Stat
          label="Registered users"
          value={Number(stats.totalUsers || 0).toLocaleString()}
          icon={Users}
        />
        <Stat
          label="Platform links"
          value={Number(stats.totalUrls || 0).toLocaleString()}
          icon={Link2}
        />
        <Stat
          label="Platform clicks"
          value={Number(stats.totalClicks || 0).toLocaleString()}
          icon={Activity}
        />
      </div>

      <section className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>All Platform Links</h2>
            <p className="subtle">
              View every URL created by users across LinkForge.
            </p>
          </div>
          <span className="count">{urls.length} links</span>
        </div>

        <LinkSectionControls
          query={urlQuery}
          setQuery={setUrlQuery}
          sort={urlSort}
          setSort={setUrlSort}
          count={filteredPlatformUrls.length}
        />

        {filteredPlatformUrls.length ? (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SHORT CODE</th>
                    <th>DESTINATION</th>
                    <th>CREATED BY</th>
                    <th>CREATED</th>
                    <th>VISIBILITY</th>
                    <th>STATUS</th>
                  </tr>
                </thead>

                <tbody>
                  {(urlsExpanded
                    ? filteredPlatformUrls
                    : filteredPlatformUrls.slice(0, 5)
                  ).map((u) => (
                    <tr key={u.id}>
                      <td>{u.shortCode}</td>
                      <td className="destination" title={u.originalUrl}>
                        {u.originalUrl}
                      </td>
                      <td>{u.createdBy || "Deleted user"}</td>
                      <td>
                        {u.createdAt
                          ? new Date(u.createdAt).toLocaleDateString()
                          : "—"}
                      </td>
                      <td>
                        <span
                          className={`pill ${u.isPublic ? "reviewed" : ""}`}
                        >
                          {u.isPublic ? "Public" : "Private"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`pill ${
                            u.status === "Blocked"
                              ? "actioned"
                              : u.status === "Expired"
                                ? "dismissed"
                                : "reviewed"
                          }`}
                        >
                          {u.status || "Active"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredPlatformUrls.length > 5 && (
              <button
                className="btn secondary"
                onClick={() => setUrlsExpanded(!urlsExpanded)}
              >
                {urlsExpanded
                  ? "Show less"
                  : `Show all ${filteredPlatformUrls.length} links`}
                <ChevronDown
                  size={15}
                  style={{
                    transform: urlsExpanded ? "rotate(180deg)" : "none",
                  }}
                />
              </button>
            )}
          </>
        ) : (
          <Empty
            title="No links found"
            text={
              urlQuery
                ? "No platform links match your search."
                : "Platform links will appear here."
            }
          />
        )}
      </section>

      {error && <div className="alert error">{error}</div>}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Reported links</h2>
            <p className="subtle">
              Review user-submitted reports and take action.
            </p>
          </div>
          <span className="count">{reports.length} reports</span>
        </div>

        {reports.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SHORT CODE</th>
                  <th>REASON</th>
                  <th>DESCRIPTION</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {reports.map((r) => (
                  <tr key={r.id}>
                    <td>{r.shortCode}</td>
                    <td>{r.reason}</td>
                    <td className="destination">{r.description || "—"}</td>

                    <td>
                      <span className={`pill ${r.status}`}>{r.status}</span>
                    </td>

                    <td>
                      {r.status === "pending" ? (
                        <div className="row-actions">
                          <button
                            className="btn tiny secondary"
                            disabled={busyReport === r.id}
                            onClick={() => moderate(r.id, "reviewed")}
                          >
                            Review
                          </button>

                          <button
                            className="btn tiny danger-btn"
                            disabled={busyReport === r.id}
                            onClick={() => moderate(r.id, "block")}
                          >
                            Block URL
                          </button>

                          <button
                            className="btn tiny secondary"
                            disabled={busyReport === r.id}
                            onClick={() => moderate(r.id, "dismissed")}
                          >
                            Dismiss
                          </button>
                        </div>
                      ) : (
                        <span className="subtle">
                          {r.status === "actioned"
                            ? "URL blocked"
                            : r.status === "reviewed"
                              ? "Review completed"
                              : "Report dismissed"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No reports to review"
            text="Reported links will appear here."
          />
        )}
      </section>

      <section className="panel section-gap">
        <div className="panel-head">
          <div>
            <h2>Registered users</h2>
            <p className="subtle">Accounts on the platform</p>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>NAME</th>
                <th>EMAIL</th>
                <th>ROLE</th>
                <th>JOINED</th>
              </tr>
            </thead>

            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <span className="pill">{u.role}</span>
                  </td>
                  <td>
                    {u.createdAt
                      ? new Date(u.createdAt).toLocaleDateString()
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function PublicPreviewPage() {
  const { shortCode } = useParams();

  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [reason, setReason] = useState("phishing");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadPreview() {
      try {
        setError("");
        const result = await request(
          `/api/preview/${encodeURIComponent(shortCode)}`,
        );

        setPreview(result.data);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }

    loadPreview();
  }, [shortCode]);

  async function submitReport(e) {
    e.preventDefault();

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      await request(`/api/preview/${encodeURIComponent(shortCode)}/report`, {
        method: "POST",
        body: {
          reason,
          description: description.trim(),
        },
      });

      setSuccess("Thank you. Your report has been submitted for review.");

      setDescription("");
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="public-preview-wrap">
        <div className="public-preview-card">Loading link information...</div>
      </main>
    );
  }

  return (
    <main className="public-preview-wrap">
      <section className="public-preview-card">
        <div className="brand">
          <span className="brand-mark">
            <Link2 size={20} />
          </span>
          LinkForge
        </div>

        <p className="eyebrow">LINK INFORMATION</p>

        <h1>Link preview</h1>

        {error && !preview && <div className="alert error">{error}</div>}

        {preview && (
          <>
            <div className="preview-detail">
              <span>SHORT CODE</span>
              <strong>{preview.shortCode}</strong>
            </div>

            <div className="preview-detail">
              <span>DESTINATION</span>
              <a
                href={preview.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {preview.originalUrl}
                <ExternalLink size={13} />
              </a>
            </div>

            <div className="preview-detail">
              <span>SECURITY STATUS</span>

              <span className={`security-status ${preview.security?.status}`}>
                {preview.security?.status || "unknown"}
              </span>
            </div>

            {preview.security?.status === "unsafe" && (
              <div className="alert error">
                This destination has been flagged as suspicious. Avoid opening
                it unless you know it is safe.
              </div>
            )}

            {preview.security?.status === "unavailable" && (
              <div className="alert">
                Security information is currently unavailable. Exercise caution
                before visiting this destination.
              </div>
            )}

            <div className="report-section">
              <h2>Report this link</h2>

              <p className="subtle">
                Think this link is malicious or misleading? Submit a report for
                administrator review.
              </p>

              {success ? (
                <div className="alert success">{success}</div>
              ) : (
                <form className="form-stack" onSubmit={submitReport}>
                  <Field label="Reason for reporting">
                    <select
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    >
                      <option value="phishing">Phishing</option>
                      <option value="malware">Malware</option>
                      <option value="scam">Scam</option>
                      <option value="spam">Spam</option>
                      <option value="other">Other</option>
                    </select>
                  </Field>

                  <Field label="Additional details (optional)">
                    <textarea
                      rows="4"
                      maxLength={1000}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Explain why you think this link should be reviewed..."
                    />
                    <small className="hint">Maximum 1000 characters.</small>
                  </Field>

                  {error && <div className="alert error">{error}</div>}

                  <button className="btn primary full" disabled={submitting}>
                    {submitting ? "Submitting..." : "Submit report"}
                  </button>
                </form>
              )}
            </div>
          </>
        )}

        <p className="auth-foot">LinkForge · Link management and security</p>
      </section>
    </main>
  );
}

export default App;
