import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Settings } from '../core/models';

const MESSAGES = ['Huwag kalimutan ang hulog mo today!', 'Kahit konti, basta tuloy-tuloy ang ipon!', 'Kamusta na ang alkansya mo?'];
const IDS = [1, 2, 3, 4, 5, 6, 7].map((id) => ({ id }));

export const canRemind = () => Capacitor.isNativePlatform();

/** Replaces all scheduled reminders. Returns false if notification permission was denied. */
export async function applyReminders(s: Settings): Promise<boolean> {
  if (!canRemind()) return true;
  await LocalNotifications.cancel({ notifications: IDS });
  if (!s.reminders_enabled) return true;
  let p = await LocalNotifications.checkPermissions();
  if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
  if (p.display !== 'granted') return false;
  const [hour, minute] = s.reminder_time.split(':').map(Number);
  // one repeating entry per weekday so the message varies
  const days = s.reminder_frequency === 'weekly' ? [s.reminder_weekday] : [1, 2, 3, 4, 5, 6, 7];
  await LocalNotifications.schedule({
    notifications: days.map((weekday) => ({
      id: weekday, title: 'Kalanching', body: MESSAGES[weekday % MESSAGES.length],
      schedule: { on: { weekday, hour, minute }, allowWhileIdle: true },
    })),
  });
  return true;
}
