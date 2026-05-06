export interface Product {
  id: string;
  name: string;
  section: string;
  desc?: string;
  price: number;
  colors?: { name: string; hex: string }[];
  sizes?: string[];
  stock: 'in' | 'out' | 'low';
  isNew: boolean;
  img?: string;
  createdAt: any;
  updatedAt: any;
}

export interface Section {
  id: string;
  name: string;
  createdAt: any;
}

export interface PaymentMethod {
  id: string;
  type: string;
  name: string;
  number: string;
  createdAt: any;
}

export interface Contact {
  id: string;
  name: string;
  section?: string;
  number: string;
  createdAt: any;
}

export interface CartItem {
  key: string;
  id: string;
  name: string;
  price: number;
  img?: string;
  color?: string;
  size?: string;
  qty: number;
}
