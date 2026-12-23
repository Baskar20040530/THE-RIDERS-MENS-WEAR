import React, { createContext, useContext, useState, useEffect } from 'react';

export interface CartItem {
  id: number;
  name: string;
  barcode: string;
  sku: string;
  price: number;
  mrp: number;
  quantity: number;
  selectedSize: string;
  selectedColor: string;
  discountPercentage: number;
  gstPercentage: number;
}

export interface LoyaltyCustomer {
  id: number;
  name: string;
  phone: string;
  membershipStatus: string;
  loyaltyPoints: number;
  walletBalance: number;
}

export interface HeldCart {
  id: string;
  holdTime: string;
  items: CartItem[];
  customer: LoyaltyCustomer | null;
  notes: string;
}

interface CartContextType {
  items: CartItem[];
  customer: LoyaltyCustomer | null;
  couponCode: string;
  cartNotes: string;
  heldCarts: HeldCart[];
  addToCart: (product: any, size?: string, color?: string) => void;
  removeFromCart: (productId: number, size: string, color: string) => void;
  updateQuantity: (productId: number, size: string, color: string, qty: number) => void;
  updateDiscount: (productId: number, size: string, color: string, discount: number) => void;
  updateGst: (productId: number, size: string, color: string, gst: number) => void;
  setCustomer: (customer: LoyaltyCustomer | null) => void;
  setCouponCode: (coupon: string) => void;
  setCartNotes: (notes: string) => void;
  clearCart: () => void;
  holdCart: () => void;
  resumeCart: (heldId: string) => void;
  deleteHeldCart: (heldId: string) => void;
  getTotals: () => {
    subtotal: number;
    discountTotal: number;
    gstTotal: number;
    grandTotal: number;
  };
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const [customer, setCustomerState] = useState<LoyaltyCustomer | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [cartNotes, setCartNotes] = useState('');
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);

  // Walk-in customer default config
  const WALK_IN_CUSTOMER: LoyaltyCustomer = {
    id: 1,
    name: 'Walk-in Customer',
    phone: '0000000000',
    membershipStatus: 'SILVER',
    loyaltyPoints: 0,
    walletBalance: 0.00
  };

  useEffect(() => {
    // Set default customer
    if (!customer) {
      setCustomerState(WALK_IN_CUSTOMER);
    }
  }, []);

  const addToCart = (product: any, size = 'M', color = 'Blue') => {
    setItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.id === product.id && item.selectedSize === size && item.selectedColor === color
      );

      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex].quantity += 1;
        return updated;
      }

      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          barcode: product.barcode,
          sku: product.sku,
          price: product.sellingPrice,
          mrp: product.mrp,
          quantity: 1,
          selectedSize: size,
          selectedColor: color,
          discountPercentage: product.discountPercentage || 0,
          gstPercentage: product.gstPercentage || 5,
        },
      ];
    });
  };

  const removeFromCart = (productId: number, size: string, color: string) => {
    setItems((prev) =>
      prev.filter((item) => !(item.id === productId && item.selectedSize === size && item.selectedColor === color))
    );
  };

  const updateQuantity = (productId: number, size: string, color: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(productId, size, color);
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.id === productId && item.selectedSize === size && item.selectedColor === color
          ? { ...item, quantity: qty }
          : item
      )
    );
  };

  const updateDiscount = (productId: number, size: string, color: string, discount: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === productId && item.selectedSize === size && item.selectedColor === color
          ? { ...item, discountPercentage: Math.max(0, Math.min(100, discount)) }
          : item
      )
    );
  };

  const updateGst = (productId: number, size: string, color: string, gst: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === productId && item.selectedSize === size && item.selectedColor === color
          ? { ...item, gstPercentage: Math.max(0, Math.min(28, gst)) }
          : item
      )
    );
  };

  const setCustomer = (cust: LoyaltyCustomer | null) => {
    setCustomerState(cust || WALK_IN_CUSTOMER);
  };

  const clearCart = () => {
    setItems([]);
    setCustomerState(WALK_IN_CUSTOMER);
    setCouponCode('');
    setCartNotes('');
  };

  const holdCart = () => {
    if (items.length === 0) return;
    const newHeld: HeldCart = {
      id: `HELD_${Date.now()}`,
      holdTime: new Date().toLocaleTimeString(),
      items: [...items],
      customer: customer,
      notes: cartNotes,
    };
    setHeldCarts((prev) => [...prev, newHeld]);
    clearCart();
  };

  const resumeCart = (heldId: string) => {
    const held = heldCarts.find((c) => c.id === heldId);
    if (held) {
      setItems(held.items);
      setCustomerState(held.customer);
      setCartNotes(held.notes);
      setHeldCarts((prev) => prev.filter((c) => c.id !== heldId));
    }
  };

  const deleteHeldCart = (heldId: string) => {
    setHeldCarts((prev) => prev.filter((c) => c.id !== heldId));
  };

  const getTotals = () => {
    let subtotal = 0;
    let discountTotal = 0;
    let gstTotal = 0;

    items.forEach((item) => {
      // Calculate unit rate after line item discounts
      const originalSubtotal = item.mrp * item.quantity;
      const discountVal = originalSubtotal * (item.discountPercentage / 100);
      const discountedSubtotal = originalSubtotal - discountVal;

      subtotal += originalSubtotal;
      discountTotal += discountVal;

      // Extract tax out of inclusive selling prices: Value = Price - (Price / (1 + Tax%))
      const gstVal = discountedSubtotal - (discountedSubtotal / (1 + item.gstPercentage / 100));
      gstTotal += gstVal;
    });

    // Apply Coupon Code (Mock engine rules)
    if (couponCode.toUpperCase() === 'WELCOME10') {
      const extraDiscount = (subtotal - discountTotal) * 0.10;
      discountTotal += extraDiscount;
    } else if (couponCode.toUpperCase() === 'ELITE500') {
      discountTotal += Math.min(500, (subtotal - discountTotal));
    }

    const grandTotal = Math.max(0, subtotal - discountTotal);

    return {
      subtotal: Math.round(subtotal * 100) / 100,
      discountTotal: Math.round(discountTotal * 100) / 100,
      gstTotal: Math.round(gstTotal * 100) / 100,
      grandTotal: Math.round(grandTotal * 100) / 100,
    };
  };

  return (
    <CartContext.Provider
      value={{
        items,
        customer,
        couponCode,
        cartNotes,
        heldCarts,
        addToCart,
        removeFromCart,
        updateQuantity,
        updateDiscount,
        updateGst,
        setCustomer,
        setCouponCode,
        setCartNotes,
        clearCart,
        holdCart,
        resumeCart,
        deleteHeldCart,
        getTotals,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
};
