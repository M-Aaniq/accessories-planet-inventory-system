export interface Category {
  id: string;
  name: string;
}

export interface Accessory {
  id: string;
  categoryId: string;
  name: string;
  stock: number;
  purchasePrice?: number;
  imagePath?: string | null;
}

export interface Transaction {
  id: string;
  accessoryId: string;
  type: 'purchase' | 'sale';
  quantity: number;
  price?: number;
  date: string;
  customerName?: string | null;
  billId?: string | null;
}

export const isPendingPayment = (transaction: Transaction) =>
  transaction.type === 'sale' && (transaction.price || 0) <= 0;

// Temporary Mock Data for testing the UI
export const mockCategories: Category[] = [
  { id: '1', name: 'Phone Cases' },
  { id: '2', name: 'Screen Protectors' },
  { id: '3', name: 'Chargers & Cables' },
];

export const mockAccessories: Accessory[] = [
  { id: '101', categoryId: '1', name: 'iPhone 15 Pro Leather Case', stock: 45 },
  { id: '102', categoryId: '1', name: 'Galaxy S24 Clear Case', stock: 20 },
  { id: '201', categoryId: '2', name: 'iPhone 15 Tempered Glass', stock: 120 },
  { id: '301', categoryId: '3', name: '20W USB-C Power Adapter', stock: 65 },
];
