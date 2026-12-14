-- name: CreateEnrichmentJob :one
INSERT INTO enrichment_jobs (
    user_id,
    source_type,
    source_object_key,
    source_url,
    status
) VALUES (
    @user_id,
    @source_type,
    @source_object_key,
    @source_url,
    'pending'
)
RETURNING
    id,
    user_id,
    source_type,
    source_object_key,
    source_url,
    status,
    extracted_draft,
    error_message,
    created_at,
    updated_at;

-- name: GetEnrichmentJobByID :one
SELECT
    id,
    user_id,
    source_type,
    source_object_key,
    source_url,
    status,
    extracted_draft,
    error_message,
    created_at,
    updated_at
FROM enrichment_jobs
WHERE id = @id
  AND user_id = @user_id;

-- name: UpdateEnrichmentJobStatus :one
UPDATE enrichment_jobs
SET
    status = @status,
    extracted_draft = @extracted_draft,
    error_message = @error_message,
    updated_at = NOW()
WHERE id = @id
  AND user_id = @user_id
RETURNING
    id,
    user_id,
    source_type,
    source_object_key,
    source_url,
    status,
    extracted_draft,
    error_message,
    created_at,
    updated_at;
