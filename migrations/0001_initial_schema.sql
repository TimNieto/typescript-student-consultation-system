CREATE TABLE students (
    id TEXT PRIMARY KEY NOT NULL,
    student_number TEXT NOT NULL UNIQUE
        CHECK (length(trim(student_number)) > 0),
    full_name TEXT NOT NULL
        CHECK (length(trim(full_name)) > 0)
);

CREATE TABLE consultations (
    id TEXT PRIMARY KEY NOT NULL,
    student_id TEXT NOT NULL,
    degree_program TEXT NOT NULL
        CHECK (length(trim(degree_program)) > 0),
    year_level TEXT
        CHECK (year_level IS NULL OR length(trim(year_level)) > 0),
    purpose TEXT NOT NULL
        CHECK (length(trim(purpose)) > 0),
    concerns TEXT NOT NULL DEFAULT '[]'
        CHECK (
            CASE
                WHEN json_valid(concerns)
                THEN json_type(concerns) = 'array'
                ELSE 0
            END
        ),
    status TEXT NOT NULL DEFAULT 'Pending'
        CHECK (status IN (
            'Pending',
            'Approved',
            'Rejected',
            'Completed'
        )),
    created_at TEXT NOT NULL DEFAULT (
        strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    ),
    updated_at TEXT NOT NULL DEFAULT (
        strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    ),
    version INTEGER NOT NULL DEFAULT 1
        CHECK (typeof(version) = 'integer' AND version >= 1),
    FOREIGN KEY (student_id)
        REFERENCES students(id)
        ON DELETE RESTRICT
);

CREATE TABLE administrators (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    email TEXT NOT NULL UNIQUE COLLATE NOCASE
        CHECK (length(trim(email)) > 0),
    password_hash TEXT NOT NULL
        CHECK (length(trim(password_hash)) > 0),
    login_attempts INTEGER NOT NULL DEFAULT 0
        CHECK (
            typeof(login_attempts) = 'integer'
            AND login_attempts >= 0
        ),
    login_window_expires_at INTEGER
        CHECK (
            login_window_expires_at IS NULL
            OR (
                typeof(login_window_expires_at) = 'integer'
                AND login_window_expires_at > 0
            )
        )
);

CREATE TABLE admin_sessions (
    token_hash TEXT PRIMARY KEY NOT NULL
        CHECK (length(trim(token_hash)) > 0),
    administrator_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
        CHECK (typeof(expires_at) = 'integer' AND expires_at > 0),
    FOREIGN KEY (administrator_id)
        REFERENCES administrators(id)
        ON DELETE CASCADE
);

CREATE INDEX idx_consultations_student
    ON consultations(student_id, created_at DESC);

CREATE INDEX idx_consultations_status
    ON consultations(status, created_at DESC);
