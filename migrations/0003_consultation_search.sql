ALTER TABLE consultations
ADD COLUMN search_text TEXT NOT NULL DEFAULT '';

CREATE INDEX idx_consultations_created
ON consultations(created_at DESC, id DESC);
