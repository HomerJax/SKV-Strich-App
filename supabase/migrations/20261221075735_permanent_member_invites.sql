-- Player invite links remain reusable until explicitly deleted.
-- Admin invite expiration and all authorization checks stay unchanged.
ALTER TABLE public.invites ALTER COLUMN expires_at DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.keep_member_invites_permanent()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NEW.role = 'member' THEN
    NEW.expires_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER keep_member_invites_permanent
BEFORE INSERT OR UPDATE OF role, expires_at ON public.invites
FOR EACH ROW EXECUTE FUNCTION public.keep_member_invites_permanent();

UPDATE public.invites SET expires_at = NULL WHERE role = 'member';
