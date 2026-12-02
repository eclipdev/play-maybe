/* Firebase bağlantısı. Canlıya çıkarken "canli" bölümüne kendi projenin değerleri yazılır (bkz. KURULUM.md).
   Bu değerler gizli değildir; veriyi database.rules.json korur. */
window.PLAYMAYBE_AYAR = (() => {
  const canli = { databaseURL: "", apiKey: "" };
  const yerel = { databaseURL: "http://127.0.0.1:9000", ns: "demo-playmaybe-default-rtdb", apiKey: "yerel", authURL: "http://127.0.0.1:9099/identitytoolkit.googleapis.com", tokenURL: "http://127.0.0.1:9099/securetoken.googleapis.com" };
  if (["localhost", "127.0.0.1"].includes(location.hostname)) return yerel;
  return { authURL: "https://identitytoolkit.googleapis.com", tokenURL: "https://securetoken.googleapis.com", ...canli };
})();
