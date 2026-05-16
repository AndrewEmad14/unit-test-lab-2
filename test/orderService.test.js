// ─────────────────────────────────────────────────────────────
// jest.mock() calls MUST come before any require() statements.
// Jest hoists them to the very top of the file at compile time,
// so the mocked versions are in place before any module loads.
// ─────────────────────────────────────────────────────────────

// Replace the entire paymentService module with an auto-mock.
// Every exported function becomes a jest.fn() — a spy that
// records calls but does nothing by default (returns undefined).
jest.mock('../services/paymentService.js');

// Same treatment for emailService. We'll give both of these
// real return values inside each test using mockResolvedValue.
jest.mock('../services/emailService.js');

// ─── Imports ─────────────────────────────────────────────────
// Because jest.mock() already ran (hoisted), these require()
// calls receive the mocked modules, not the real ones.
const { placeOrder }              = require('../services/orderService');
const { charge }                  = require('../services/paymentService');
const { sendOrderConfirmation }   = require('../services/emailService');

// ─── Test Suite ──────────────────────────────────────────────
describe('placeOrder', () => {

  // beforeEach runs before EVERY test in this describe block.
  // jest.clearAllMocks() resets:
  //   • call counts  (mock.calls, mock.instances)
  //   • return values set with mockReturnValue / mockResolvedValue
  //   • any recorded results
  // This prevents state from one test leaking into the next.
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── Test 1 ───────────────────────────────────────────────
  // Happy path: all dependencies succeed, verify the return shape.
  it('returns an object with orderId and transactionId on success', async () => {

    // Tell the mock what to resolve with when called.
    // mockResolvedValue(x) is shorthand for
    //   charge.mockImplementation(() => Promise.resolve(x))
    // The transactionId here is what the real Stripe would return;
    // we'll check that it flows all the way through to the result.
    charge.mockResolvedValue({ success: true, transactionId: 'txn_123' });

    // sendOrderConfirmation just needs to resolve without crashing.
    // We don't care about its return value in this test.
    sendOrderConfirmation.mockResolvedValue({ sent: true });

    // Call the real placeOrder — it will hit our mocks, not Stripe/SendGrid.
    const result = await placeOrder('user_1', 'user@example.com', 50);

    // expect.objectContaining checks for a *subset* of the object.
    // orderId is dynamic (uses Date.now()), so we just confirm it exists
    // and is a string — we don't need to match the exact value.
    expect(result).toEqual(
      expect.objectContaining({
        orderId:       expect.any(String),  // 'order_<timestamp>' — shape check only
        transactionId: 'txn_123',           // must be exactly what charge returned
      })
    );
  });

  // ── Test 2 ───────────────────────────────────────────────
  // Verify the "glue": does placeOrder pass the right arguments
  // to sendOrderConfirmation?  This tests the wiring, not the math.
  it('calls sendOrderConfirmation with the correct email and transactionId', async () => {

    charge.mockResolvedValue({ success: true, transactionId: 'txn_abc' });
    sendOrderConfirmation.mockResolvedValue({ sent: true });

    await placeOrder('user_2', 'buyer@shop.com', 100);

    // toHaveBeenCalledWith asserts the mock was invoked at least once
    // with EXACTLY these arguments (deep equality).
    // If placeOrder passes the wrong email or forgets to forward
    // the transactionId, this test fails — catching a wiring bug.
    expect(sendOrderConfirmation).toHaveBeenCalledWith(
      'buyer@shop.com', // first arg — the email passed into placeOrder
      'txn_abc'         // second arg — the transactionId from charge's response
    );
  });

  // ── Test 3 ───────────────────────────────────────────────
  // Guard clause: amount <= 0 should throw before any I/O happens.
  it('throws "Invalid amount" and never calls charge when amount is 0', async () => {

    // We do NOT set up mockResolvedValue for charge here.
    // If charge were called, it would return undefined and
    // result.success would be falsy — masking the real failure.
    // Leaving it un-configured makes an accidental call obvious.

    // rejects.toThrow asserts that the returned Promise rejects
    // with an Error whose message matches the string exactly.
    await expect(placeOrder('user_3', 'x@x.com', 0))
      .rejects
      .toThrow('Invalid amount');

    // The validation error must have fired before charge was reached.
    // not.toHaveBeenCalled() checks call count === 0.
    expect(charge).not.toHaveBeenCalled();
  });

  // ── Test 4 ───────────────────────────────────────────────
  // Downstream guard: a failed charge must abort before emailing.
  it('throws "Payment failed" and never calls sendOrderConfirmation when charge fails', async () => {

    // Simulate Stripe declining the card.
    // success: false is what triggers the 'Payment failed' branch.
    charge.mockResolvedValue({ success: false });

    await expect(placeOrder('user_4', 'y@y.com', 75))
      .rejects
      .toThrow('Payment failed');

    // No email should ever be sent for a failed payment.
    // This is a critical business-rule test — leaking a confirmation
    // email on a failed charge would be a serious bug.
    expect(sendOrderConfirmation).not.toHaveBeenCalled();
  });

});




