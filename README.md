# Dukaan Bahi-Khata — Shop Ledger

Simple shop inventory + sales ledger app. Poora data isi browser ke local storage mein save hota hai — koi backend/server nahi chahiye. GitHub Pages pe free host ho sakta hai.

## Kya kya hai isme
- Product jodo, stock (batches) add karo — har batch ka apna purchase date aur cost rehta hai
- Bikri record karo — purana (pehle khareeda) stock FIFO tarike se pehle use hota hai
- Dashboard — total products, stock value, aaj ki sale/profit, low stock alert
- Reports — date range se filter karke dekho, PDF export (quick full report + custom range PDF), dono aapke branding rang mein
- Settings — dukaan ka naam, branding color, low stock threshold
- Backup/Restore — JSON file mein pura data download/upload kar sakte ho (zaroor use karo, kyunki data sirf browser mein hai)

## GitHub Pages pe host kaise karein (phone se)

1. GitHub app ya browser mein naya repository banao (jaise `shop-ledger`)
2. Repo khol kar **Add file → Upload files** pe jao
3. Ye saari files ek saath select karke upload kar do (koi folder banane ki zarurat nahi — sab files repo ke root mein rehti hain):
   `index.html`, `style.css`, `app.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon-32.png`, `favicon-64.png`
4. "Commit changes" dabao
5. Repository ke **Settings → Pages** mein jao, "Source" mein `main` branch + `/ (root)` select karo, Save karo
6. 1-2 minute mein app live: `https://<aapka-username>.github.io/shop-ledger/`

## Zaroori baat: data kahan store hota hai

Ye app **localStorage** use karta hai — matlab data us specific browser aur device mein save hota hai jahan aap use kar rahe ho. Agar:
- Aap browser ka cache/history clear karoge, ya
- Kisi doosre device/browser se site khologe, ya
- Incognito/private mode use karoge

...to purana data nahi dikhega. Isliye **Settings tab mein "Backup Download Karo"** button se regularly (roz ya haftey mein ek baar) backup JSON file download karke kahin safe rakh lena. Zaroorat padne pe "Backup Restore Karo" se wapas load kar sakte ho.

## PWA (App banana) — PWABuilder se

Is app mein ab `manifest.json` aur `sw.js` (service worker) already add ho chuke hain, jo PWABuilder ko chahiye hote hain. Steps:

1. Pehle upar wale steps se GitHub Pages pe app ko live karo — PWABuilder ko ek live URL chahiye (`https://<username>.github.io/shop-ledger/`)
2. https://www.pwabuilder.com pe jao
3. Apna GitHub Pages URL daal kar "Start" dabao
4. Ye scan karega aur "Manifest" + "Service Worker" dono green tick dikhayega (kyunki wo pehle se add hain)
5. "Package for Stores" pe jao → **Android** chuno → package generate karke download karo (ye APK ya AAB banega)
6. APK ko phone mein install kar sakte ho, ya AAB ko Play Store pe upload kar sakte ho

Icons already `icons/` folder mein hain (192px, 512px, maskable versions, apple-touch-icon) — PWABuilder inhe manifest se khud utha lega.

### Offline kaam karega?
Haan — service worker (`sw.js`) app ki files (HTML/CSS/JS/fonts/PDF library) cache kar leta hai, to internet na ho tab bhi app khulega aur data (jo local storage mein hai) dikhega. PDF export bhi offline kaam karega.

### Agar icon apna design karwana ho
Filhaal ek simple "ledger book" icon gold-on-ink-blue rangon mein banaya gaya hai jo app ke theme se match karta hai. Agar apna logo/design chahiye to bata dena, `icons/` folder ki files replace kar dunga.

## Files
Sab files repo ke root mein rehti hain (koi subfolder nahi — isse phone se upload karna aasaan hai):
- `index.html` — app ka structure
- `style.css` — styling (ledger/receipt theme)
- `app.js` — sara logic (data, FIFO stock, sales, reports, PDF)
- `manifest.json` — PWA config (app naam, icons, colors)
- `sw.js` — service worker (offline caching)
- `icon-192.png`, `icon-512.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon-32.png`, `favicon-64.png` — app icons
