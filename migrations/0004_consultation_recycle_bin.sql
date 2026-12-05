ALTER TABLE consultations
ADD COLUMN deleted_at INTEGER DEFAULT NULL
CHECK (
    deleted_at IS NULL OR
    (typeof(deleted_at) = 'integer' AND deleted_at > 0)
);

ALTER TABLE consultations
ADD COLUMN deleted_by TEXT DEFAULT NULL
CHECK (
    (deleted_at IS NULL AND deleted_by IS NULL)
    OR
    (
        deleted_at IS NOT NULL
        AND deleted_by IS NOT NULL
        AND deleted_by IN ('Student', 'Professor')
    )
);

CREATE INDEX idx_consultations_deleted
ON consultations(deleted_at)
WHERE deleted_at IS NOT NULL;
