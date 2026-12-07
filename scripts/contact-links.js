(() => {
  'use strict';
  const config = window.GRIEGOS_CONFIG;
  if (!config) return;
  const phoneLabel = number => /^53\d{8}$/.test(number)
    ? `+53 ${number.slice(2, 6)} ${number.slice(6)}` : `+${number}`;
  document.querySelectorAll('[data-contact-link]').forEach(link => {
    const number = config.contacts?.[link.dataset.contactLink];
    if (/^\d{10,15}$/.test(number || '')) link.href = `https://wa.me/${number}`;
  });
  document.querySelectorAll('[data-contact-label]').forEach(label => {
    const number = config.contacts?.[label.dataset.contactLabel];
    if (/^\d{10,15}$/.test(number || '')) label.textContent = `WhatsApp · ${phoneLabel(number)}`;
  });
  document.querySelectorAll('[data-contact-number]').forEach(label => {
    const number = config.contacts?.[label.dataset.contactNumber];
    if (/^\d{10,15}$/.test(number || '')) label.textContent = phoneLabel(number);
  });
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.contacts?.email || '')) {
    document.querySelectorAll('[data-contact-email]').forEach(link => {
      link.href = `mailto:${config.contacts.email}`;
    });
    document.querySelectorAll('[data-contact-email-text]').forEach(label => {
      label.textContent = config.contacts.email;
    });
  }
  document.querySelectorAll('[data-social-link]').forEach(link => {
    const url = config.social?.[link.dataset.socialLink];
    if (typeof url === 'string' && url.startsWith('https://')) link.href = url;
  });
})();
