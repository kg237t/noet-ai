
CREATE TABLE public.ncert_pdf_cache (
  url_hash text PRIMARY KEY,
  url text NOT NULL,
  pdf_base64 text NOT NULL,
  size_bytes integer NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ncert_pdf_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "NCERT cache readable by everyone"
ON public.ncert_pdf_cache FOR SELECT
USING (true);
