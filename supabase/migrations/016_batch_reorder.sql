CREATE OR REPLACE FUNCTION batch_update_link_order(
  p_profile_id UUID,
  p_link_ids UUID[]
)
RETURNS VOID AS $$
DECLARE
  v_idx INTEGER := 0;
  v_link_id UUID;
BEGIN
  FOR i IN 1..array_length(p_link_ids, 1) LOOP
    UPDATE links
    SET sort_order = i - 1
    WHERE id = p_link_ids[i]
      AND profile_id = p_profile_id;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION batch_update_link_order(UUID, UUID[]) TO service_role;