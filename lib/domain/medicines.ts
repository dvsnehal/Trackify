// Panel: structured medicines. Built only from what the person entered, in date order. The app
// never infers a medicine, a dose or an interaction.
export type MedicineEvent = { event_date: string; type: string; medicine: string | null; dose: string | null };
export type Medicine = { name: string; dose: string | null; since: string | null; stopped: string | null };

const START = new Set(["medication_started", "supplement_started"]);
const STOP = new Set(["medication_stopped", "supplement_stopped"]);

export function medicineList(events: MedicineEvent[]): Medicine[] {
  const byName = new Map<string, Medicine>();
  for (const e of [...events].sort((a, b) => a.event_date.localeCompare(b.event_date))) {
    if (!e.medicine?.trim()) continue;
    const key = e.medicine.trim().toLowerCase();
    let m = byName.get(key);
    if (!m || (START.has(e.type) && m.stopped)) {
      m = { name: e.medicine.trim(), dose: null, since: null, stopped: null }; // restarted: a new course
      byName.set(key, m);
    }
    if (START.has(e.type)) m.since = e.event_date;
    if (STOP.has(e.type)) m.stopped = e.event_date;
    else if (e.dose) m.dose = e.dose;
  }
  return [...byName.values()].sort((a, b) => Number(!!a.stopped) - Number(!!b.stopped) || a.name.localeCompare(b.name));
}
