/* Firebase bağlantısı. "canli" bölümünde play-maybe projesinin herkese açık web değerleri durur. googleGiris, Firebase konsolunda Google açılınca true yapılır.
   Bu değerler gizli değildir; veriyi database.rules.json korur. */
window.PLAYMAYBE_AYAR = (() => {
  const canli = {
    databaseURL: "https://play-maybe-default-rtdb.europe-west1.firebasedatabase.app",
    apiKey: "AIzaSyC3rG7Lu4vth5ofz4uSZB4tNr25CpS6_Eg",
    /* Giriş penceresi kendi alan adımızdan açılır (__/auth klasörü); başka adreste Firebase'inki kullanılır. */
    authDomain: /(^|\.)playmaybe\.com$/.test(location.hostname) ? "playmaybe.com" : "play-maybe.firebaseapp.com",
    googleGiris: true,
  };
  const yerel = {
    googleGiris: true,
    databaseURL: "http://127.0.0.1:9000",
    ns: "demo-playmaybe-default-rtdb",
    apiKey: "yerel",
    authURL: "http://127.0.0.1:9099/identitytoolkit.googleapis.com",
    tokenURL: "http://127.0.0.1:9099/securetoken.googleapis.com",
  };
  if (["localhost", "127.0.0.1"].includes(location.hostname)) return yerel;
  return {
    authURL: "https://identitytoolkit.googleapis.com",
    tokenURL: "https://securetoken.googleapis.com",
    ...canli,
  };
})();
