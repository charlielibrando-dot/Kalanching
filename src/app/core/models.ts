export type Status = 'active' | 'completed' | 'archived';
export type TxType = 'hulog' | 'bawas';
export type Theme = 'system' | 'light' | 'dark';

export interface Denomination { id: string; name: string; value: number; type: 'coin' | 'bill' }

/** Single source of truth for denominations. ₱20 coin and ₱20 bill are separate ids. */
export const DENOMINATIONS: readonly Denomination[] = [
  { id: 'c1', name: '₱1 coin', value: 1, type: 'coin' },
  { id: 'c5', name: '₱5 coin', value: 5, type: 'coin' },
  { id: 'c10', name: '₱10 coin', value: 10, type: 'coin' },
  { id: 'c20', name: '₱20 coin', value: 20, type: 'coin' },
  { id: 'b20', name: '₱20 bill', value: 20, type: 'bill' },
  { id: 'b50', name: '₱50 bill', value: 50, type: 'bill' },
  { id: 'b100', name: '₱100 bill', value: 100, type: 'bill' },
  { id: 'b500', name: '₱500 bill', value: 500, type: 'bill' },
  { id: 'b1000', name: '₱1,000 bill', value: 1000, type: 'bill' },
];

/** denomination id -> pieces */
export type Counts = Record<string, number>;

export interface Alkansya {
  id: string; name: string; description: string; target_amount: number; current_balance: number;
  cover_image: string; status: Status; created_at: string; updated_at: string;
}
export interface Tx {
  id: string; alkansya_id: string; cycle_id: string; transaction_type: TxType; total_amount: number;
  note: string; transaction_date: string; voided_at: string | null;
}
export interface TxItem { transaction_id: string; denomination_id: string; quantity: number; denomination_value: number }
export interface Harvest {
  id: string; alkansya_id: string; cycle_id: string; recorded_balance: number; actual_cash: number;
  difference: number; notes: string; harvest_date: string;
}
export interface Cycle {
  id: string; alkansya_id: string; starting_balance: number; final_recorded_balance: number | null;
  actual_cash: number | null; difference: number | null; status: 'open' | 'completed' | 'archived';
  started_at: string; completed_at: string | null;
}
export interface Settings {
  theme: Theme; hide_balance: number; reminders_enabled: number; reminder_frequency: 'daily' | 'weekly';
  reminder_time: string; reminder_weekday: number; sounds_enabled: number; user_name: string;
}

export const COVERS = ['clay', 'piggy', 'jar', 'tin', 'bamboo', 'modern', 'generic'] as const;
export const COVER_LABELS: Record<string, string> = {
  clay: 'Palayok', piggy: 'Baboy', jar: 'Garapon', tin: 'Lata ng biskwit', bamboo: 'Kawayan', modern: 'Modern', generic: 'Simple',
};
export const ACHIEVEMENTS: Record<string, { title: string; message: string }> = {
  'first-hulog': { title: 'Unang Hulog', message: 'Nasimulan mo na, pre!' },
  'save-100': { title: 'Unang ₱100', message: 'Uy, may nadagdag na naman!' },
  'save-1000': { title: 'Unang ₱1,000', message: 'Ang sipag mo mag-ipon!' },
  'p25': { title: '25% na', message: 'Magandang simula!' },
  'p50': { title: 'Kalahati na', message: 'Konting tiis, malapit na!' },
  'p75': { title: '75% na', message: 'Konti na lang!' },
  'goal': { title: 'Goal reached!', message: "Deserve mo 'yan!" },
  'first-harvest': { title: 'Unang Harvest', message: 'Nabuksan mo na ang alkansya!' },
};
