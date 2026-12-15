import os, re
from datetime import date, datetime, timedelta, timezone
from flask import Flask, jsonify, request, send_from_directory
from flask_sqlalchemy import SQLAlchemy

OPTIONS = {
    "gender": ["Male", "Female", "Other"],
    "ward": ["General", "ICU", "Emergency", "Maternity", "Pediatric"],
    "department": ["Cardiology", "Neurology", "Orthopedics", "Pediatrics", "General Medicine"],
    "doctor": ["Dr. Rao", "Dr. Sharma", "Dr. Iyer", "Dr. Khan", "Dr. Reddy"],
}
STATUSES = ["Admitted", "Discharged"]
FIELDS = ["name", "age", "gender", "ward", "department", "doctor", "admission_date", "status"]

app = Flask(__name__, static_folder="../frontend/dist", static_url_path="")
url = os.getenv("DATABASE_URL", "sqlite:///patients.db")
url = re.sub(r"^postgres(ql)?(\+\w+)?://", "postgresql+psycopg2://", url)
app.config["SQLALCHEMY_DATABASE_URI"] = url
app.config["SQLALCHEMY_ENGINE_OPTIONS"] = {"pool_pre_ping": True}
db = SQLAlchemy(app)

class Patient(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    age = db.Column(db.Integer, nullable=False)
    gender = db.Column(db.String(20), nullable=False)
    ward = db.Column(db.String(50), nullable=False)
    department = db.Column(db.String(50), nullable=False)
    doctor = db.Column(db.String(50), nullable=False)
    admission_date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(20), nullable=False, default="Admitted")

    def to_dict(self):
        d = {f: getattr(self, f) for f in ["id"] + FIELDS}
        d["admission_date"] = self.admission_date.isoformat()
        return d

with app.app_context():
    db.create_all()

def today_ist():
    return datetime.now(timezone(timedelta(hours=5, minutes=30))).date()

def validate(data):
    """Return (clean_data, errors)."""
    if not isinstance(data, dict):
        return None, {"body": "A JSON object is required"}
    clean, errors = {}, {}

    name = str(data.get("name") or "").strip()
    if not re.fullmatch(r"[A-Za-z]+( [A-Za-z]+)*", name) or len(name) > 100:
        errors["name"] = "Name is required (letters and spaces only, max 100)"
    clean["name"] = name

    age = str(data.get("age", "")).strip()
    if not re.fullmatch(r"[0-9]{1,3}", age) or int(age) > 120:
        errors["age"] = "Age must be a whole number from 0 to 120"
    else:
        clean["age"] = int(age)

    for field, allowed in OPTIONS.items():
        if data.get(field) not in allowed:
            errors[field] = f"Select a valid {field}"
        clean[field] = data.get(field)

    try:
        clean["admission_date"] = date.fromisoformat(str(data.get("admission_date")))
        if clean["admission_date"] > today_ist():
            errors["admission_date"] = "Admission date cannot be in the future"
    except ValueError:
        errors["admission_date"] = "A valid admission date is required"

    clean["status"] = data.get("status") or "Admitted"
    if clean["status"] not in STATUSES:
        errors["status"] = "Status must be Admitted or Discharged"
    return clean, errors

def bad(errors):
    return jsonify(error="; ".join(errors.values()), fields=errors), 400

@app.get("/api/options")
def options():
    return jsonify(OPTIONS)

@app.get("/api/patients")
def list_patients():
    q = Patient.query
    for field in ["ward", "department", "doctor"]:
        if request.args.get(field):
            q = q.filter(getattr(Patient, field) == request.args[field])
    search = request.args.get("search", "").strip()
    if search:
        q = q.filter(Patient.name.icontains(search, autoescape=True))
    return jsonify([p.to_dict() for p in q.order_by(Patient.id.desc())])

@app.post("/api/patients")
def add_patient():
    clean, errors = validate(request.get_json(silent=True))
    if errors:
        return bad(errors)
    patient = Patient(**clean)
    db.session.add(patient)
    db.session.commit()
    return jsonify(patient.to_dict()), 201

@app.put("/api/patients/<int:pid>")
def edit_patient(pid):
    patient = db.get_or_404(Patient, pid)
    clean, errors = validate(request.get_json(silent=True))
    if errors:
        return bad(errors)
    for key, value in clean.items():
        setattr(patient, key, value)
    db.session.commit()
    return jsonify(patient.to_dict())

@app.patch("/api/patients/<int:pid>/discharge")
def discharge(pid):
    patient = db.get_or_404(Patient, pid)
    patient.status = "Discharged"
    db.session.commit()
    return jsonify(patient.to_dict())

@app.delete("/api/patients/<int:pid>")
def delete_patient(pid):
    db.session.delete(db.get_or_404(Patient, pid))
    db.session.commit()
    return "", 204

@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")

if __name__ == "__main__":
    app.run(port=5000)
