import "./setup.js";
import { test } from "node:test";
import assert from "node:assert/strict";

const { calculateEmi, buildSchedule } = await import("../services/emiCalculator.js");
const { allocatePayment } = await import("../services/emiService.js");

const base = { frequency: "monthly", firstEmiDate: "2026-02-01", startDate: "2026-01-01" };
const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);

test("reducing balance EMI matches the standard formula", () => {
  const emi = calculateEmi({ principal: 150000000, interestRate: 8.5, interestMethod: "reducing", installments: 180, frequency: "monthly" });
  assert.equal(emi, 1477109); // ₹14,771.09
});

test("schedule repays exactly the principal and ends at zero", () => {
  for (const interestMethod of ["reducing", "flat", "interest_free"]) {
    for (const frequency of ["weekly", "monthly", "quarterly", "custom"]) {
      const schedule = buildSchedule({ ...base, principal: 20000033, interestRate: 12, interestMethod, installments: 37, frequency, customIntervalDays: 15 });
      assert.equal(sum(schedule.installments, "principalComponent"), 20000033);
      assert.equal(schedule.installments.at(-1).closingPrincipal, 0);
      for (const row of schedule.installments) {
        assert.ok(Number.isInteger(row.emiAmount));
        assert.equal(row.emiAmount, row.principalComponent + row.interestComponent);
      }
    }
  }
});

test("interest-free EMI is principal divided by installments", () => {
  const schedule = buildSchedule({ ...base, principal: 100000, interestRate: 0, interestMethod: "interest_free", installments: 3 });
  assert.equal(schedule.emiAmount, 33333);
  assert.equal(schedule.installments[2].emiAmount, 33334);
  assert.equal(schedule.totalInterest, 0);
});

test("flat rate interest is principal x rate x years", () => {
  const schedule = buildSchedule({ ...base, principal: 10000000, interestRate: 10, interestMethod: "flat", installments: 24 });
  assert.equal(schedule.totalInterest, 2000000);
});

test("month-end due dates keep the anchor day", () => {
  const schedule = buildSchedule({ ...base, firstEmiDate: "2026-01-31", principal: 300000, interestRate: 0, interestMethod: "interest_free", installments: 3 });
  assert.deepEqual(schedule.installments.map((r) => r.dueDate.toISOString().slice(0, 10)), ["2026-01-31", "2026-02-28", "2026-03-31"]);
});

test("custom schedule closes the principal", () => {
  const schedule = buildSchedule({ ...base, principal: 1000000, interestRate: 12, interestMethod: "reducing", frequency: "custom",
    customSchedule: [{ dueDate: "2026-03-01", amount: 400000 }, { dueDate: "2026-07-01", amount: 1 }] });
  assert.equal(schedule.installments.at(-1).closingPrincipal, 0);
  assert.equal(sum(schedule.installments, "principalComponent"), 1000000);
});

test("partial payments cover fees, then interest, then principal", () => {
  const installment = { lateFee: 100, paidLateFee: 0, interestComponent: 2000, paidInterest: 0, principalComponent: 8000, paidPrincipal: 0 };
  assert.deepEqual(allocatePayment(installment, 3000), { lateFee: 100, interest: 2000, principal: 900 });
});
