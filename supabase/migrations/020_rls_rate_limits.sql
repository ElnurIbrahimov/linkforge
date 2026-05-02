-- Enable RLS on request_rate_limits table
ALTER TABLE request_rate_limits ENABLE ROW LEVEL SECURITY;

-- The consume_request_rate_limit function uses SECURITY DEFINER, so it bypasses RLS.
-- This policy prevents direct table access while the function maintains full access.
CREATE POLICY "No direct table access" ON request_rate_limits
  FOR ALL USING (false);
