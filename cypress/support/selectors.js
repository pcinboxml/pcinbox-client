/** Selectores data-cy centralizados — deben coincidir con la UI */
export const cySelectors = {
  login: {
    form: '[data-cy="login-form"]',
    email: '[data-cy="login-email"]',
    password: '[data-cy="login-password"]',
    submit: '[data-cy="login-submit"]',
    register: '[data-cy="login-register"]',
    forgotPassword: '[data-cy="login-forgot-password"]',
    accountToggle: '[data-cy="nav-account-toggle"]',
  },
  register: {
    submit: '[data-cy="register-submit"]',
    google: '[data-cy="register-google"]',
  },
  forgotPassword: {
    email: '[data-cy="forgot-password-email"]',
    submit: '[data-cy="forgot-password-submit"]',
  },
  cart: {
    checkout: '[data-cy="cart-checkout"]',
    continueShopping: '[data-cy="cart-continue-shopping"]',
    empty: '[data-cy="cart-empty"]',
  },
  checkout: {
    nextStep: '[data-cy="checkout-next-step"]',
    emptyCart: '[data-cy="checkout-empty-cart"]',
    back: '[data-cy="checkout-back"]',
    deliveryContinue: '[data-cy="checkout-delivery-continue"]',
    paymentContinue: '[data-cy="checkout-payment-continue"]',
    confirmPurchase: '[data-cy="checkout-confirm-purchase"]',
    invoiceCheckbox: '[data-cy="checkout-invoice-checkbox"]',
    paymentMethod: (method) => `[data-cy="payment-method-${method}"]`,
    deliveryReconfigAlert: '[data-cy="delivery-reconfig-alert"]',
    deliveryReconfigAction: '[data-cy="delivery-reconfig-action"]',
  },
};
