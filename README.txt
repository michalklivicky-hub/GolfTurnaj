GOLF TURNAJE v1.2
=================
Aktualizace v1.1: registrace, přihlášení, synchronizace, oddělené účty.
Novinka v1.2: obnovovací klíč pro heslo, smazání účtu, smazání dat, omezení pokusů o přihlášení.

DŮLEŽITÉ: Obnova hesla nepoužívá e-mail. Při registraci aplikace zobrazí obnovovací klíč. Uživatel jej musí bezpečně uložit. Existující účty si mohou klíč vygenerovat v Data a zálohy po zadání hesla. Po obnovení hesla se zobrazí nový obnovovací klíč a starý přestává platit.

NASAZENÍ: nahrajte celý obsah této složky do GitHub repozitáře propojeného s Netlify. index.html musí být v kořenovém adresáři, funkce v netlify/functions/api.mjs. Vyžaduje nastavenou proměnnou GOLF_SESSION_SECRET alespoň 32 znaků; zachovejte STÁVAJÍCÍ hodnotu (změna odhlásí uživatele).

Před nasazením zálohujte data každého účtu přes Data a zálohy. Změny na serveru nejsou zpětně kompatibilní s původním přihlášením po změně hesla (záměrně se odhlásí ostatní zařízení).

DOPORUČENÝ TEST: vygenerovat klíč u stávajícího účtu, odhlásit se, obnovit heslo klíčem, přihlásit se novým heslem, ověřit zachování turnajů. Na testovacím účtu ověřit vymazání dat a pak odstranění účtu. Po odstranění musí být staré přihlášení na jiném zařízení neplatné.

BEZPEČNOST: Netlify Blobs ukládá hashe hesel přes scrypt. Obnovovací klíče jsou hashované. Server omezuje pokusy o login podle adresy/účtu. Ochrana proti sofistikovanému koordinovanému útoku a penetrační test nejsou součástí tohoto vydání; před velkým veřejným spuštěním doporučena nezávislá bezpečnostní revize.
