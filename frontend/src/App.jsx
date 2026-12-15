import { useEffect, useState } from "react";

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
const empty = () => ({ name: "", age: "", gender: "", ward: "", department: "", doctor: "", admission_date: today(), status: "Admitted" });
const label = (k) => k.replace("_", " ").replace(/^./, (c) => c.toUpperCase());

async function api(path, method = "GET", body) {
  const res = await fetch("/api" + path, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  const data = res.status === 204 ? null : await res.json().catch(() => ({}));
  if (!res.ok) throw data?.error ? data : { error: "Server error. Please try again." };
  return data;
}

function validate(f) {
  const e = {};
  if (!/^[A-Za-z]+( [A-Za-z]+)*$/.test(f.name.trim())) e.name = "Letters and spaces only";
  if (!/^\d{1,3}$/.test(f.age) || Number(f.age) > 120) e.age = "Whole number from 0 to 120";
  ["gender", "ward", "department", "doctor"].forEach((k) => { if (!f[k]) e[k] = "Required"; });
  if (!f.admission_date || f.admission_date > today()) e.admission_date = "Required, not in the future";
  return e;
}

export default function App() {
  const [options, setOptions] = useState({});
  const [patients, setPatients] = useState([]);
  const [filters, setFilters] = useState({ search: "", ward: "", department: "", doctor: "" });
  const [form, setForm] = useState(empty());
  const [editId, setEditId] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState(0); // bump to reload the list

  useEffect(() => { api("/options").then(setOptions).catch((e) => setMessage(e.error)); }, []);
  useEffect(() => {
    let current = true; // ignore replies to older searches
    api("/patients?" + new URLSearchParams(filters))
      .then((d) => current && setPatients(d))
      .catch((e) => current && setMessage(e.error));
    return () => { current = false; };
  }, [filters, version]);

  const reset = () => { setForm(empty()); setEditId(null); setErrors({}); };
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function run(action, done) {
    try { await action(); setMessage(done); setVersion((v) => v + 1); return true; }
    catch (err) { setErrors(err.fields || {}); setMessage(err.error || "Network error"); return false; }
  }

  async function submit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    const ok = await run(() => api(editId ? `/patients/${editId}` : "/patients", editId ? "PUT" : "POST", form), editId ? "Patient updated" : "Patient added");
    if (ok) reset();
  }

  function edit(p) {
    setForm({ ...p, age: String(p.age) });
    setEditId(p.id); setErrors({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function remove(p) {
    if (!window.confirm(`Delete ${p.name}? This cannot be undone.`)) return;
    run(() => api(`/patients/${p.id}`, "DELETE"), "Patient deleted").then((ok) => ok && p.id === editId && reset());
  }

  async function markDischarged(p) {
    const ok = await run(() => api(`/patients/${p.id}/discharge`, "PATCH"), "Patient discharged");
    if (ok && p.id === editId) reset();
  }

  const select = (name, value, onChange, first) => (
    <select name={name} value={value} onChange={onChange} aria-label={label(name)}>
      <option value="">{first}</option>
      {(options[name] || []).map((o) => <option key={o}>{o}</option>)}
    </select>
  );
  const field = (name, control) => (
    <label key={name}>{label(name)}{control}{errors[name] && <small>{errors[name]}</small>}</label>
  );

  return (
    <main>
      <h1>Patient Admissions</h1>
      {message && <p className="message" role="status">{message}</p>}
      <form onSubmit={submit} noValidate className="card grid">
        <h2>{editId ? "Edit patient" : "Add patient"}</h2>
        {field("name", <input name="name" value={form.name} onChange={change} />)}
        {field("age", <input name="age" inputMode="numeric" value={form.age} onChange={change} />)}
        {["gender", "ward", "department", "doctor"].map((k) => field(k, select(k, form[k], change, "Select")))}
        {field("admission_date", <input type="date" name="admission_date" max={today()} value={form.admission_date} onChange={change} />)}
        {field("status", <select name="status" value={form.status} onChange={change}><option>Admitted</option><option>Discharged</option></select>)}
        <div className="actions">
          <button>{editId ? "Save changes" : "Add patient"}</button>
          {editId && <button type="button" className="plain" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <div className="card grid">
        <input placeholder="Search by name" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        {["ward", "department", "doctor"].map((k) => (
          <div key={k}>{select(k, filters[k], (e) => setFilters({ ...filters, [k]: e.target.value }), `All ${k}s`)}</div>
        ))}
      </div>

      {patients.length === 0 && <p>No patients found.</p>}
      <section className="list">
        {patients.map((p) => (
          <article key={p.id} className="card">
            <h3>{p.name} <span className={"badge " + p.status}>{p.status}</span></h3>
            <p>{p.age} yrs · {p.gender} · {p.ward} ward</p>
            <p>{p.department} · {p.doctor}</p>
            <p>Admitted on {p.admission_date}</p>
            <div className="actions">
              <button className="plain" onClick={() => edit(p)}>Edit</button>
              {p.status === "Admitted" && <button onClick={() => markDischarged(p)}>Discharge</button>}
              <button className="danger" onClick={() => remove(p)}>Delete</button>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
