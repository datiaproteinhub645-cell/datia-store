# Supplement Store (storefront + admin)

## Run it
1. Install Node.js 18 or newer.
2. In this folder run `npm install`, then `npm start`.
3. Open http://localhost:3000 (store) and http://localhost:3000/admin (admin).

## First admin password
On the first start the terminal prints `FIRST ADMIN PASSWORD: ...`. To choose your own, start with `ADMIN_PASSWORD=YourPassword npm start` (Windows PowerShell: `$env:ADMIN_PASSWORD="YourPassword"; npm start`). Change it later in Admin > Settings. Passwords are stored hashed.

## Logo and name
Put your logo at `public/logo.png` (transparent PNG or white version), or upload it in Admin > Settings. Set the store name, WhatsApp number (with country code), low-stock threshold and currency there too.

## Deploy
Use any host that runs Node and keeps a disk (Render, Railway, Fly.io, a VPS). Start command: `npm start`. Set `NODE_ENV=production` (secure cookies, needs HTTPS) and mount a persistent disk, pointing `DATA_DIR` to it (the database and uploads live there). Back up that folder.

## Sample data
`public/products.json` (7 products, also the import sample), `sample-data.json` (3 bundles, 2 recipes). Both load automatically on first run. Recipe nutrition values are estimates: edit them in Admin > Recipes.

## Test checklist
1. Home shows hero, search, Bestsellers (Whey is pinned) and 3 bundles.
2. Products lists all 7; Fat Burner is greyed with "Out of stock"; Multivitamin shows "Only 3 left".
3. Type "zzz" in search: request form appears; submit it. It opens WhatsApp and appears in Admin > Orders > Item requests.
4. Add items and a bundle to the cart, place an order with name, phone, address. WhatsApp opens with the message; the order shows in Admin as New; stock drops.
5. Try ordering more than the stock: you get a clear error and nothing is saved.
6. Recipes: open each recipe and check protein, ingredients and numbered steps.
7. Admin: log in, wrong password is rejected, log out. Open /api/admin/orders while logged out: 401.
8. Products: add, edit, delete, pin. Import `products.json`: preview appears; upload a bad file to see the errors.
9. Stock: change a quantity; set the threshold in Settings and check the low-stock list.
10. Bundles and Recipes: add, edit, delete.
11. Settings: change store name, WhatsApp number, upload a logo and check header, footer, tab title, favicon, admin login and the WhatsApp heading all update. Change the password and log in again.


## Order verification on WhatsApp (default, free)
1. A new order is saved as **Awaiting WhatsApp** and its stock is held. The customer is told to send the WhatsApp message; it arrives from their real number with the order ID.
2. When you see the message, set the order to **Confirmed** in Admin > Orders (then Delivered).
3. Cancelling an order puts its stock back automatically. Re-opening a cancelled order takes the stock again, if enough is left.
4. Orders still Awaiting WhatsApp after 4 hours are cancelled automatically and the stock is released. Change this with `ORDER_HOLD_MINUTES` (set `0` to turn it off).

## Fake-order protections
- **Order limits:** Admin > Settings. Default 3 orders per phone number and 5 per device/IP in 24 hours (cancelled orders do not count). 0 means no limit.
- **Block list:** Admin > Blocked, or tap "Block number" on any order. Blocked numbers cannot order.
- **Delivery area:** Admin > Settings > Delivery pin codes (for example `400001, 4000, 560`). Customers must enter a pin code that starts with one of these. Leave empty to deliver everywhere.
- **Email code (optional, free):** customers must enter a 6-digit code sent to their email (valid 5 minutes, 5 tries, rate-limited). It proves the email, not the phone. It turns on when you set `SMTP_HOST`. Example with Gmail (needs 2-Step Verification and an App Password): `SMTP_HOST=smtp.gmail.com SMTP_PORT=465 SMTP_USER=you@gmail.com SMTP_PASS=yourapppassword SMTP_FROM=you@gmail.com`. Check your email provider's free sending limits. For testing without email, set `EMAIL_OTP=1` and the code prints in the terminal. After updating run `npm install` again.
