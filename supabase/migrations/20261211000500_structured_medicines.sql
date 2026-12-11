-- Panel: structured medicines. Name and dose exactly as the person typed them (the dose as the
-- doctor wrote it); the app never suggests, checks or converts either. Older notes keep only their
-- free-text label: names are not guessed from it.
alter table public.treatment_events
  add column medicine text check (char_length(medicine) between 1 and 80),
  add column dose text check (char_length(dose) between 1 and 40);
