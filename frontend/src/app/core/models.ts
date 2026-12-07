export type UserRole = 'trabajador' | 'administrador';

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  roleName: string;
  area: string;
  idArea: number | null;
  photo: string | null;
  permissions: string[];
}

export interface Preferences {
  notifications: boolean;
  dnd: boolean;
  reminders: boolean;
  visualRest: boolean;
  /** Consentimiento local: captura puntual y aproximada al iniciar una pausa. */
  approximateLocation: boolean;
}

export type PauseKind = 'start' | 'active' | 'lunch';
export type PauseStatus = 'pending' | 'completed' | 'postponed' | 'cancelled' | 'info';

/** Elemento de la línea de tiempo del día del trabajador. */
export interface DayPause {
  id: string;
  /** HH:mm en hora local. */
  time: string;
  title: string;
  subtitle: string;
  kind: PauseKind;
  status: PauseStatus;
  durationMin: number;
  period: 'mañana' | 'tarde';
  routineId: number | null;
  /** Fecha ISO del cupo del cronograma o de la pausa registrada. */
  scheduledAt: string | null;
  /** Pausa registrada en el backend para este cupo, si existe. */
  pausaId: number | null;
}

export type DayMood = 'happy' | 'sad' | 'neutral' | 'pending';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
}

export interface HistoryDay {
  date: string;
  label: string;
  completed: number;
  total: number;
  mood: DayMood;
}

export type MascotPose = 'idle' | 'arms-up' | 'eyes' | 'wave' | 'breathe';

export interface Exercise {
  id: string;
  name: string;
  instruction: string;
  seconds: number;
  pose: MascotPose;
  tip: string;
  videoId: number | null;
}

export interface Routine {
  id: number;
  name: string;
  description: string;
  category: string;
  duration: string;
  pose: MascotPose;
  tint: string;
  exercises: Exercise[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  /** Etiqueta contextual del aviso: "Hoy", "Logro", "Privacidad" o la hora del registro. */
  time: string;
  read: boolean;
  /** Aviso institucional de consentimiento, no una pausa. */
  isConsent: boolean;
}
