window.StoreAPI = {
  async request(path, body) {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Request failed.');
    return result;
  },
  saveCheckout(value) {
    sessionStorage.setItem('checkout', JSON.stringify(value));
  },
  getCheckout() {
    try { return JSON.parse(sessionStorage.getItem('checkout')) || {}; } catch (error) { return {}; }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const form = document.querySelector('#purchaseForm');
  if (!form) return;
  const checkoutLink = form.querySelector('a[href="adddress page.html"]');
  if (!checkoutLink) return;
  checkoutLink.addEventListener('click', () => {
    const productName = document.querySelector('h1')?.textContent.trim() || 'Phone';
    const quantity = Number(form.querySelector('[name="quantity"], #quantity')?.value || 1);
    const selected = form.querySelector('[name="storage"]');
    const amount = Number(selected?.value || document.querySelector('[data-price]')?.dataset.price || 1) * quantity;
    StoreAPI.saveCheckout({ product: { name: productName, quantity, amount } });
  });
});
