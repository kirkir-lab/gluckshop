export type Product = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: "draft" | "active";
  images: string[];
  createdAt: string;
  updatedAt: string;
};

export type Variant = {
  id: string;
  productId: string;
  size: string | null;
  fabric: string | null;
  design: string | null;
  sku: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
};

export type ShippingZone = {
  id: string;
  name: string;
  postalCodes: string[];
  isFallback: boolean;
  cost: number;
};

export type OrderStatus =
  | "pendiente"
  | "pendiente_transferencia"
  | "pagado"
  | "en_preparacion"
  | "enviado"
  | "entregado"
  | "cancelado";

export type Order = {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingMethod: "pickup" | "courier";
  shippingAddress: string | null;
  postalCode: string | null;
  pickupNote: string | null;
  shippingZoneId: string | null;
  shippingCost: number;
  paymentMethod: "mercadopago" | "transfer";
  status: OrderStatus;
  mpPaymentId: string | null;
  total: number;
  createdAt: string;
};

export type OrderItem = {
  id: string;
  orderId: string;
  variantId: string;
  quantity: number;
  unitPrice: number;
};

export type CartLine = {
  variantId: string;
  productName: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  imageUrl: string | null;
};
