import test, { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCheckoutTotal,
  processPayment,
  filterTransactionsByService,
  calculateSummary
} from '../src/pos-logic.js';

describe('Unit Test Modul Logika POS (POS Logic Unit Testing)', () => {

  describe('2.1.1 Pengujian White Box Method: calculateCheckoutTotal()', () => {
    
    it('Path 1: Keranjang kosong tanpa diskon dan tanpa pajak', () => {
      const res = calculateCheckoutTotal([], 'NOMINAL', 0, []);
      assert.equal(res.subtotal, 0);
      assert.equal(res.discount, 0);
      assert.equal(res.afterDiscount, 0);
      assert.equal(res.tax, 0);
      assert.equal(res.grandTotal, 0);
    });

    it('Path 2: Keranjang berisi item normal tanpa diskon dan tanpa pajak', () => {
      const cart = [
        { name: 'Kopi Susu Gula Aren', price: 18000, qty: 2 },
        { name: 'Cuci Mobil Hidrolik', price: 50000, qty: 1 }
      ];
      const res = calculateCheckoutTotal(cart, 'NOMINAL', 0, []);
      assert.equal(res.subtotal, 86000);
      assert.equal(res.discount, 0);
      assert.equal(res.afterDiscount, 86000);
      assert.equal(res.tax, 0);
      assert.equal(res.grandTotal, 86000);
    });

    it('Path 3: Keranjang normal dengan diskon persentase valid (10%)', () => {
      const cart = [
        { name: 'Matcha Latte', price: 20000, qty: 2 } // 40.000
      ];
      const res = calculateCheckoutTotal(cart, 'PERCENT', 10, []);
      assert.equal(res.subtotal, 40000);
      assert.equal(res.discount, 4000);
      assert.equal(res.afterDiscount, 36000);
      assert.equal(res.tax, 0);
      assert.equal(res.grandTotal, 36000);
    });

    it('Path 4: Keranjang normal dengan diskon nominal dan pajak aktif PB1 (11%)', () => {
      const cart = [
        { name: 'Butter Croissant', price: 20000, qty: 3 } // 60.000
      ];
      const taxes = [{ name: 'PB1 Resto', pct: 11, active: true }];
      // Subtotal 60.000, Diskon 10.000 -> After: 50.000 -> Tax 11% = 5.500 -> Total 55.500
      const res = calculateCheckoutTotal(cart, 'NOMINAL', 10000, taxes);
      assert.equal(res.subtotal, 60000);
      assert.equal(res.discount, 10000);
      assert.equal(res.afterDiscount, 50000);
      assert.equal(res.tax, 5500);
      assert.equal(res.grandTotal, 55500);
    });

    it('Path 5: Diskon melebihi subtotal (Cap boundary constraint)', () => {
      const cart = [
        { name: 'Americano', price: 15000, qty: 1 }
      ];
      const taxes = [{ name: 'PB1 Resto', pct: 11, active: true }];
      // Subtotal 15.000, Diskon 50.000 -> Diskon ter-cap 15.000 -> After 0 -> Tax 0 -> Total 0
      const res = calculateCheckoutTotal(cart, 'NOMINAL', 50000, taxes);
      assert.equal(res.subtotal, 15000);
      assert.equal(res.discount, 15000);
      assert.equal(res.afterDiscount, 0);
      assert.equal(res.tax, 0);
      assert.equal(res.grandTotal, 0);
    });

    it('Path 6: Multi-pajak dengan filter aktif dan non-aktif', () => {
      const cart = [
        { name: 'Cuci Motor Premium', price: 25000, qty: 2 } // 50.000
      ];
      const taxes = [
        { name: 'Pajak Daerah', pct: 10, active: true },
        { name: 'Service Charge', pct: 5, active: true },
        { name: 'Pajak Hiburan', pct: 20, active: false } // tidak dihitung
      ];
      // 50.000 x 15% = 7.500 -> Total 57.500
      const res = calculateCheckoutTotal(cart, 'NOMINAL', 0, taxes);
      assert.equal(res.subtotal, 50000);
      assert.equal(res.discount, 0);
      assert.equal(res.tax, 7500);
      assert.equal(res.grandTotal, 57500);
    });
  });

  describe('2.1.2 Pengujian Method: processPayment()', () => {
    
    it('Skenario Tunai Valid: Uang tunai mencukupi menghasilkan kembalian', () => {
      const res = processPayment(85000, 'CASH', 100000);
      assert.equal(res.success, true);
      assert.equal(res.status, 'LUNAS');
      assert.equal(res.change, 15000);
      assert.equal(res.shortfall, 0);
    });

    it('Skenario Tunai Gagal (Boundary): Uang tunai kurang dari total tagihan', () => {
      const res = processPayment(85000, 'CASH', 50000);
      assert.equal(res.success, false);
      assert.equal(res.status, 'KURANG');
      assert.equal(res.change, 0);
      assert.equal(res.shortfall, 35000);
    });

    it('Skenario Digital: QRIS dan Transfer Bank exact amount tanpa kembalian', () => {
      const resQris = processPayment(50000, 'QRIS');
      assert.equal(resQris.success, true);
      assert.equal(resQris.status, 'LUNAS');
      assert.equal(resQris.change, 0);

      const resTf = processPayment(120000, 'TRANSFER');
      assert.equal(resTf.success, true);
      assert.equal(resTf.status, 'LUNAS');
    });
  });

  describe('2.1.3 Pengujian Agregasi & Filter Layanan: filterTransactionsByService() & calculateSummary()', () => {
    const mockTrx = [
      { id: 'TRX-1001', total: 40000, items: [{ name: 'Kopi', price: 20000, qty: 2, category: 'KAFE' }] },
      { id: 'TRX-1002', total: 50000, items: [{ name: 'Cuci', price: 50000, qty: 1, category: 'CUCI' }] },
      { id: 'TRX-1003', total: 70000, items: [
        { name: 'Kopi', price: 20000, qty: 1, category: 'KAFE' },
        { name: 'Cuci', price: 50000, qty: 1, category: 'CUCI' }
      ]}
    ];

    const mockExp = [
      { id: 'EXP-1', amount: 30000, category: 'KAFE', fundSource: 'KASIR', reimbursementStatus: 'SETTLED' },
      { id: 'EXP-2', amount: 20000, category: 'CUCI', fundSource: 'KARYAWAN', reimbursementStatus: 'PENDING' }
    ];

    it('Filter transaksi Kafe, Carwash, dan All bekerja presisi', () => {
      const kafeOnly = filterTransactionsByService(mockTrx, 'KAFE');
      assert.equal(kafeOnly.length, 2); // TRX-1001 dan TRX-1003

      const cuciOnly = filterTransactionsByService(mockTrx, 'CUCI');
      assert.equal(cuciOnly.length, 2); // TRX-1002 dan TRX-1003

      const all = filterTransactionsByService(mockTrx, 'ALL');
      assert.equal(all.length, 3);
    });

    it('Kalkulasi Dashboard: Omset, Pengeluaran, Talangan Pending, dan Laba Bersih', () => {
      const summary = calculateSummary(mockTrx, mockExp);
      assert.equal(summary.totalTrx, 3);
      assert.equal(summary.totalOmset, 160000);
      assert.equal(summary.totalKafeOmset, 60000); // 40k + 20k
      assert.equal(summary.totalCuciOmset, 100000); // 50k + 50k
      assert.equal(summary.totalExpenses, 50000);
      assert.equal(summary.totalReimbPending, 20000);
      assert.equal(summary.netProfit, 110000); // 160k - 50k
      assert.equal(summary.profitMarginPct, 69); // round(110k/160k * 100)
    });
  });

});
