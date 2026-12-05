CREATE TABLE consultations_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id TEXT NOT NULL,
  degree_program TEXT NOT NULL CHECK (length(trim(degree_program)) > 0),
  year_level TEXT CHECK (year_level IS NULL OR length(trim(year_level)) > 0),
  purpose TEXT NOT NULL CHECK (length(trim(purpose)) > 0),
  concerns TEXT NOT NULL DEFAULT '[]' CHECK (
    CASE WHEN json_valid(concerns)
      THEN json_type(concerns) = 'array'
      ELSE 0
    END
  ),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Approved', 'Rejected', 'Completed')
  ),
  created_at TEXT NOT NULL DEFAULT (
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  ),
  updated_at TEXT NOT NULL DEFAULT (
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  ),
  version INTEGER NOT NULL DEFAULT 1 CHECK (
    typeof(version) = 'integer' AND version >= 1
  ),
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT
);

INSERT INTO consultations_new (
  student_id, degree_program, year_level, purpose,
  concerns, status, created_at, updated_at, version
)
SELECT
  student_id, degree_program, year_level, purpose,
  concerns, status, created_at, updated_at, version
FROM consultations
ORDER BY created_at ASC, id ASC;

DROP TABLE consultations;

ALTER TABLE consultations_new RENAME TO consultations;

CREATE INDEX idx_consultations_student
ON consultations(student_id, created_at DESC);

CREATE INDEX idx_consultations_status
ON consultations(status, created_at DESC);
