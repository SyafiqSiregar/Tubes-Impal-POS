/**
 * pos-logic.js
 * Modul logika murni kalkulasi dan validasi transaksi POS Raya Koffie & 439 Carwash
 * Digunakan untuk eksekusi logika aplikasi, unit testing, dan verifikasi White Box / Black Box.
 */

export function calculateCheckoutTotal(cartItems, discountType = 'NOMINAL', discountVal = 0, activeTaxes = []) {
  let subtotal = 0;
  
  // Node 1 & 2: Validasi dan iterasi item keranjang
  if (Array.isArray(cartItems) && cartItems.length > 0) {
    for (let i = 0; i < cartItems.length; i++) {
      const item = cartItems[i];
      const qty = (typeof item.qty === 'number' && item.qty > 0) ? item.qty : 1;
      const price = (typeof item.price === 'number' && item.price >= 0) ? item.price : 0;
      subtotal += (price * qty);
    }
  }

  // Node 4 & 5: Perhitungan diskon persentase atau nominal
  let discountNominal = 0;
  const numDiscountVal = Number(discountVal) || 0;
  if (numDiscountVal > 0) {
    if (discountType === 'PERCENT') {
      discountNominal = subtotal * (numDiscountVal / 100);
    } else {
      discountNominal = numDiscountVal;
    }
  }

  // Node 8: Cap nominal diskon agar tidak melebihi subtotal
  if (discountNominal > subtotal) {
    discountNominal = subtotal;
  }

  const afterDiscount = subtotal - discountNominal;

  // Node 10 & 11: Perhitungan akumulasi pajak aktif
  let taxNominal = 0;
  if (Array.isArray(activeTaxes) && activeTaxes.length > 0) {
    let totalTaxPct = 0;
    for (let j = 0; j < activeTaxes.length; j++) {
      const t = activeTaxes[j];
      if (t && t.active && typeof t.pct === 'number' && t.pct > 0) {
        totalTaxPct += t.pct;
      }
    }
    taxNominal = Math.round(afterDiscount * (totalTaxPct / 100));
  }

  const grandTotal = Math.round(afterDiscount + taxNominal);

  return {
    subtotal: Math.round(subtotal),
    discount: Math.round(discountNominal),
    afterDiscount: Math.round(afterDiscount),
    tax: taxNominal,
    grandTotal
  };
}

export function processPayment(grandTotal, paymentMethod = 'CASH', cashGiven = 0) {
  const total = Math.max(0, Number(grandTotal) || 0);
  const method = String(paymentMethod).toUpperCase();

  if (method === 'CASH' || method === 'TUNAI') {
    const cash = Number(cashGiven) || 0;
    if (cash < total) {
      return {
        success: false,
        status: 'KURANG',
        shortfall: total - cash,
        change: 0,
        message: 'Nominal uang tunai kurang dari total tagihan'
      };
    }
    return {
      success: true,
      status: 'LUNAS',
      shortfall: 0,
      change: cash - total,
      paid: cash,
      method: 'CASH',
      message: 'Pembayaran tunai berhasil diverifikasi'
    };
  }

  if (method === 'QRIS' || method === 'TRANSFER' || method === 'DEBIT') {
    return {
      success: true,
      status: 'LUNAS',
      shortfall: 0,
      change: 0,
      paid: total,
      method,
      message: `Pembayaran ${method} berhasil diverifikasi`
    };
  }

  return {
    success: false,
    status: 'INVALID_METHOD',
    shortfall: total,
    change: 0,
    message: 'Metode pembayaran tidak dikenali'
  };
}

export function filterTransactionsByService(transactions, service = 'ALL') {
  if (!Array.isArray(transactions)) return [];
  if (service === 'ALL') return transactions;

  return transactions.filter(trx => {
    let hasKafe = false;
    let hasCuci = false;

    if (Array.isArray(trx.items) && trx.items.length > 0) {
      trx.items.forEach(item => {
        if (item.category === 'KAFE') hasKafe = true;
        if (item.category === 'CUCI') hasCuci = true;
      });
    } else {
      if (trx.type === 'Carwash') hasCuci = true;
      else hasKafe = true;
    }

    if (service === 'KAFE') return hasKafe;
    if (service === 'CUCI') return hasCuci;
    return true;
  });
}

export function calculateSummary(transactions = [], expenses = []) {
  let totalKafeOmset = 0;
  let totalCuciOmset = 0;
  let totalOmset = 0;

  transactions.forEach(trx => {
    totalOmset += (Number(trx.total) || 0);
    if (Array.isArray(trx.items) && trx.items.length > 0) {
      trx.items.forEach(item => {
        const itemSub = (Number(item.price) || 0) * (Number(item.qty) || 1);
        if (item.category === 'KAFE') totalKafeOmset += itemSub;
        if (item.category === 'CUCI') totalCuciOmset += itemSub;
      });
    } else {
      if (trx.type === 'Carwash') totalCuciOmset += (Number(trx.total) || 0);
      else totalKafeOmset += (Number(trx.total) || 0);
    }
  });

  let totalExpenses = 0;
  let totalReimbPending = 0;

  expenses.forEach(exp => {
    const amt = Number(exp.amount) || 0;
    totalExpenses += amt;
    if (exp.fundSource === 'KARYAWAN' && exp.reimbursementStatus === 'PENDING') {
      totalReimbPending += amt;
    }
  });

  const netProfit = totalOmset - totalExpenses;

  return {
    totalTrx: transactions.length,
    totalOmset,
    totalKafeOmset,
    totalCuciOmset,
    totalExpenses,
    totalReimbPending,
    netProfit,
    profitMarginPct: totalOmset > 0 ? Math.round((netProfit / totalOmset) * 100) : 0
  };
}
