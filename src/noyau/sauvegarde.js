// Sauvegarde automatique dans le navigateur.
const CLE = 'destine.sauvegarde.v1';
const CLE_META = 'destine.meta.v1';

export const Sauvegarde = {
  existe() { try { return !!localStorage.getItem(CLE); } catch { return false; } },
  lire() { try { return JSON.parse(localStorage.getItem(CLE) || 'null'); } catch { return null; } },
  ecrire(etat) { try { localStorage.setItem(CLE, JSON.stringify({ ...etat, date: Date.now() })); return true; } catch { return false; } },
  effacer() { try { localStorage.removeItem(CLE); } catch { /* rien */ } },
  /** Petites notes hors partie : nombre de parties lancées, intro déjà vue... */
  meta() { try { return JSON.parse(localStorage.getItem(CLE_META) || '{}'); } catch { return {}; } },
  noterMeta(patch) { try { localStorage.setItem(CLE_META, JSON.stringify({ ...this.meta(), ...patch })); } catch { /* rien */ } },
};
