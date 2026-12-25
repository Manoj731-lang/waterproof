Run (Node.js 18 or newer, nothing to install):
  Linux/Mac:           ADMIN_PASSWORD='choose-a-long-password' node server.js
  Windows PowerShell:  $env:ADMIN_PASSWORD='choose-a-long-password'; node server.js
Website: http://localhost:3000    Admin: http://localhost:3000/admin

Hosting: needs a Node.js host with HTTPS and a disk that keeps files after restart.
data.json holds content and enquiries (customer phone numbers): back it up, keep it private.
Restarting the server logs the admin out.
Behind a proxy, the enquiry and login limits are shared by all visitors.

Contact page and enquiry notifications:
The contact page shows Vijayawada as a service area, not a street-address pin.
Email notifications use Resend. Configure RESEND_API_KEY and RESEND_FROM_EMAIL
with a verified sender, plus BUSINESS_EMAIL (defaults to manojpinnika@gmail.com).
Do not put API keys in source files or share them in chat.

WhatsApp notifications use Meta WhatsApp Cloud API. Configure
WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_GRAPH_API_VERSION,
WHATSAPP_BUSINESS_TEMPLATE, and WHATSAPP_CUSTOMER_TEMPLATE. The business
template must have five body parameters in this order: customer name, phone,
email, service, details. The customer template must have three: customer name,
service, business phone. Both templates must be approved by Meta. Optionally
set WHATSAPP_TEMPLATE_LANGUAGE (defaults to en_US) and BUSINESS_WHATSAPP
(defaults to 917032554637). Customer WhatsApp messages are sent only when the
customer checks the WhatsApp opt-in box.

For local PowerShell testing, set the provider values in the current terminal
before starting node server.js. Enquiries are stored even when a provider is
not configured; the response and form status clearly report which notifications
were not sent. Use HTTPS in production.
