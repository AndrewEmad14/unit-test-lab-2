// jest.mock() calls MUST come before any require() statements.

jest.mock('../service/paymentService');
jest.mock('../service/emailService');


//these require() calls receive the mocked modules, not the real ones.
const { placeOrder }            = require('../service/orderService');
const { charge }                = require('../service/paymentService');
const { sendOrderConfirmation } = require('../service/emailService');


describe('placeOrder', () => {

  
  // This prevents state from one test leaking into the next.
  beforeEach(() => {
    jest.clearAllMocks();
  });

  
  // Happy path: all dependencies succeed, verify the return shape.
  it('returns an object with orderId and transactionId on success', async () => {

   
    charge.mockResolvedValue({ success: true, transactionId: 'txn_123' });

    
    sendOrderConfirmation.mockResolvedValue({ sent: true });

    const result = await placeOrder('user_1', 'user@example.com', 50);

   
    expect(result).toEqual(
      expect.objectContaining({
        orderId:       expect.any(String),  
        transactionId: 'txn_123',           
      })
    );
  });

  it('calls sendOrderConfirmation with the correct email and transactionId', async () => {

    charge.mockResolvedValue({ success: true, transactionId: 'txn_abc' });
    sendOrderConfirmation.mockResolvedValue({ sent: true });

    await placeOrder('user_2', 'buyer@shop.com', 100);


    expect(sendOrderConfirmation).toHaveBeenCalledWith(
      'buyer@shop.com', // first arg — the email passed into placeOrder
      'txn_abc'         // second arg — the transactionId from charge's response
    );
  });

  it('throws "Invalid amount" and never calls charge when amount is 0', async () => {

    
    await expect(placeOrder('user_3', 'x@x.com', 0))
      .rejects
      .toThrow('Invalid amount');

  
    expect(charge).not.toHaveBeenCalled();
  });

  // ── Test 4 ───────────────────────────────────────────────
  it('throws "Payment failed" and never calls sendOrderConfirmation when charge fails', async () => {

 
    charge.mockResolvedValue({ success: false });

    await expect(placeOrder('user_4', 'y@y.com', 75))
      .rejects
      .toThrow('Payment failed');

   
    expect(sendOrderConfirmation).not.toHaveBeenCalled();
  });

});