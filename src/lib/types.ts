export type Role = 'clerk' | 'manager';
export type Unit = 'ks' | 'm' | 'bal';
export type MoveType = 'in' | 'out' | 'count';

export interface Product {
  id: number; ean: string; name: string; unit: Unit; location: string;
  min_qty: number; qty: number; active: boolean; low: boolean;
}
export interface Movement {
  id: number; at: number; type: MoveType; delta: number; before: number; after: number; note: string; user: string;
  product_id: number; product: string; ean: string; unit: Unit;
}
export interface ProductDetail extends Product { movements: Movement[] }
export interface Dashboard { items: number; low: number; today: number; reorder: (Product & { missing: number })[] }
export interface Code { ean: string; name: string; unit: Unit; location: string }
